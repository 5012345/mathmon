// PvP 판정: 두 기기가 같은 대전 기록(MatchDoc)으로 같은 결과를 계산한다. 서버가 따로 판정하지 않는다.
//
// 매 라운드 두 학생이 동시에 각자 상대 몬스터 속성의 문제를 푼다.
//   정답 100%. 바로 앞 라운드에 이어 연속으로 맞히면 120% (연속 정답)
//   (몬스터 변경 라운드는 연속을 끊지도 잇지도 않는다)
//   오답·시간 초과: 50%
// 두 공격은 동시에 들어간다. 몬스터 3마리가 모두 쓰러지면 진다. 동시에 모두 쓰러지면 무승부.
// 문제 대신 '몬스터 변경'을 고르면 그 라운드는 공격하지 않고 몬스터만 바뀐다 (상대 공격은 새 몬스터가 받는다).
// 레벨: 모두 Lv.1 기준으로 계산하고, 팀 평균 레벨이 높은 쪽만 차 1마다 +1%, 최대 +2% (monsters.ts pvpLevel).

import { attackDamage, maxHp, monsterById, pvpLevel, type Monster, type Verdict } from '../data/monsters';
import type { MatchDoc, TeamSlot } from '../net/backend';

export const TEAM_SIZE = 3;

/** 판정 규칙 번호. 판정은 각 기기가 따로 계산하므로, 번호가 다른 화면끼리는 대전하지 않는다.
 *  판정(resolveMatch)이나 데미지 규칙을 바꾸면 1 올린다. (2 = 연속 정답 120%) */
export const PVP_RULE = 2;

/** 라운드별 문제 난이도: 1~2라운드 1단계, 3~4라운드 2단계, 그 뒤 3단계 */
export const roundLevel = (round: number): 1 | 2 | 3 => (round <= 2 ? 1 : round <= 4 ? 2 : 3);

export interface Side {
  uid: string;
  name: string;
  team: Monster[];
  lv: number[]; // 실제 레벨 (화면 표시용)
  blv: number; // 대전 계산용 레벨 (pvpLevel)
  hp: number[];
  max: number[];
  active: number; // 지금 싸우는 몬스터 번호 (팀 길이와 같으면 모두 쓰러짐)
}

export interface RoundLog {
  round: number;
  verdict: Record<string, Verdict>;
  damage: Record<string, number>; // uid 가 준 데미지
  ms: Record<string, number>;
  knocked: string[]; // 이번 라운드에 몬스터가 쓰러진 uid
}

export interface MatchState {
  ready: boolean; // 두 명 모두 팀을 냈는가
  sides: Side[];
  round: number; // 지금 진행 중인 라운드 (1부터)
  logs: RoundLog[];
  finished: boolean;
  winner: string | null; // uid, 무승부 null
  forfeit: boolean;
  streak: Record<string, boolean>; // 바로 앞에 푼 라운드를 맞혔는가 → 이번에 맞히면 120%
}

export function matchIdFor(a: string, b: string, stamp: number): string {
  const [x, y] = [a, b].sort();
  return `${x}_${y}_${stamp}`;
}

export function resolveMatch(doc: MatchDoc | null): MatchState {
  const players = doc?.players ?? {};
  const uids = Object.keys(players).sort();
  const sides: Side[] = uids.map((uid) => {
    const slots = (players[uid].team ?? [])
      .map((t: TeamSlot | string) => (typeof t === 'string' ? { id: t, lv: 1 } : t))
      .map((t) => ({ m: monsterById(t.id), lv: Math.max(1, t.lv ?? 1) }))
      .filter((t): t is { m: Monster; lv: number } => !!t.m)
      .slice(0, TEAM_SIZE);
    const team = slots.map((t) => t.m);
    const lv = slots.map((t) => t.lv);
    return { uid, name: players[uid].name, team, lv, blv: 1, hp: [] as number[], max: [] as number[], active: 0 };
  });
  const avg = (s: Side) => (s.lv.length ? s.lv.reduce((a, b) => a + b, 0) / s.lv.length : 1);
  for (const s of sides) {
    const opp = sides.find((o) => o !== s);
    s.blv = opp ? pvpLevel(avg(s), avg(opp)) : 1;
    s.max = s.team.map((m) => maxHp(m, s.blv));
    s.hp = [...s.max];
  }
  const state: MatchState = { ready: sides.length === 2 && sides.every((s) => s.team.length > 0), sides, round: 1, logs: [], finished: false, winner: null, forfeit: false, streak: {} };
  if (!state.ready) return state;

  const status = doc?.status ?? 'active';
  const [A, B] = sides;
  const alive = (s: Side) => s.active < s.team.length;
  const nextAlive = (s: Side) => {
    const i = s.hp.findIndex((h) => h > 0);
    return i < 0 ? s.team.length : i;
  };
  const applySwitch = (s: Side, to: number | undefined) => {
    if (to === undefined || to === s.active || to < 0 || to >= s.team.length || s.hp[to] <= 0) return;
    s.active = to;
  };

  for (let r = 1; r < 200; r++) {
    const entry = doc?.rounds?.[`r${r}`] ?? {};
    const ea = entry[A.uid];
    const eb = entry[B.uid];
    const done = (e?: { correct?: boolean; switchTo?: number }) => e?.correct !== undefined || e?.switchTo !== undefined;
    if (!done(ea) || !done(eb)) {
      state.round = r;
      break;
    }
    const sa = ea.switchTo !== undefined;
    const sb = eb.switchTo !== undefined;
    applySwitch(A, ea.switchTo);
    applySwitch(B, eb.switchTo);
    const verdict: Record<string, Verdict> = {};
    const ca = !sa && !!ea.correct;
    const cb = !sb && !!eb.correct;
    const ma = ea.ms ?? Infinity;
    const mb = eb.ms ?? Infinity;
    const st = state.streak;
    verdict[A.uid] = sa ? 'switch' : !ca ? 'wrong' : st[A.uid] ? 'streak' : 'correct';
    verdict[B.uid] = sb ? 'switch' : !cb ? 'wrong' : st[B.uid] ? 'streak' : 'correct';
    if (!sa) st[A.uid] = ca;
    if (!sb) st[B.uid] = cb;

    const monA = A.team[A.active];
    const monB = B.team[B.active];
    const dA = attackDamage(monA, monB, verdict[A.uid], A.blv);
    const dB = attackDamage(monB, monA, verdict[B.uid], B.blv);
    B.hp[B.active] = Math.max(0, B.hp[B.active] - dA);
    A.hp[A.active] = Math.max(0, A.hp[A.active] - dB);
    const knocked: string[] = [];
    if (A.hp[A.active] === 0) {
      A.active = nextAlive(A);
      knocked.push(A.uid);
    }
    if (B.hp[B.active] === 0) {
      B.active = nextAlive(B);
      knocked.push(B.uid);
    }
    state.logs.push({ round: r, verdict, damage: { [A.uid]: dA, [B.uid]: dB }, ms: { [A.uid]: ma, [B.uid]: mb }, knocked });
    state.round = r + 1;
    if (!alive(A) || !alive(B)) {
      state.finished = true;
      state.winner = alive(A) ? A.uid : alive(B) ? B.uid : null;
      break;
    }
  }

  if (!state.finished && status.startsWith('forfeit:')) {
    state.finished = true;
    state.forfeit = true;
    state.winner = status.slice('forfeit:'.length);
  }
  if (!state.finished && status.startsWith('left:')) {
    const left = status.slice('left:'.length);
    state.finished = true;
    state.forfeit = true;
    state.winner = uids.find((u) => u !== left) ?? null;
  }
  return state;
}
