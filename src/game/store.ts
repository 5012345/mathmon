// 게임 전체 상태. React 밖(3D 화면의 매 프레임)에서도 읽고, React 화면은 구독해서 다시 그린다.
// 2단계에서는 기기(브라우저)에만 저장한다. 3단계에서 Firebase 저장으로 옮긴다.

import { useSyncExternalStore } from 'react';
import { ATTRS, GRADE, MAX_LEVEL, MONSTERS, STARTER_ID, expToNext, type Attr, type Monster } from '../data/monsters';
import { randomCode, randomName } from '../data/names';

export const ARENA_MIN_KINDS = 5; // 아레나 대전: 도감에 서로 다른 몬스터 5종류 이상
export const TEAM_SIZE = 3; // 전투에 데려가는 몬스터 수 (서로 다른 종류)
export const START_CUBES = 10;
export const CUBE_EVERY_CORRECT = 3; // 정답 3개마다 수리 큐브 +1

export interface Owned {
  uid: string; // 개체 번호 (같은 종을 여러 마리 가질 수 있음)
  id: string; // 몬스터 종 id
  caughtAt: number;
  lv?: number; // 레벨 (없으면 1)
  exp?: number; // 지금 레벨에서 모은 경험치
}

export interface Settings {
  lite: boolean;
  flash: boolean; // 조우 점멸
  attrs: Attr[]; // 야생에서 나올 속성
  music: boolean; // 배경음
  sfx: boolean; // 효과음
}

export type Mode = 'field' | 'encounter' | 'battle' | 'arena' | 'pvp';

export interface Saved {
  version: 1;
  playerName: string;
  owned: Owned[];
  seen: string[];
  cubes: number;
  correctTotal: number;
  answeredTotal: number;
  tutorialStep: number; // 0~5 진행 중, 6 = 끝
  settings: Settings;
  saveCode: string; // 이어하기 코드 (다른 기기에서 기록을 불러올 때)
  attrStats: Partial<Record<Attr, [number, number]>>; // 속성별 [정답, 푼 문제]
  pvpPlayed: number;
  pvpWins: number;
  party: string[]; // 전투 팀: 보유 몬스터 uid (최대 3, 서로 다른 종류)
  updatedAt: number;
}

/** 선생님이 수업 방에서 정한 값 */
export interface ClassInfo {
  room: string;
  attrs: Attr[];
  arenaOpen: boolean;
  title?: string;
  showOthers: boolean; // 다른 참가자 위치 보이기
}

export type NetStatus = 'offline' | 'connecting' | 'online' | 'demo';

export interface GameState extends Saved {
  mode: Mode;
  enemyId: string | null;
  enemyLevel: number;
  tutorialBattle: boolean;
  notice: { text: string; tone: 'info' | 'warn'; at: number } | null;
  net: NetStatus;
  classInfo: ClassInfo | null;
  matchId: string | null;
}

const SAVE_KEY = 'mmi-save-v1';
export const TUTORIAL_DONE = 6;

const reducedMotion = (() => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
})();

function fresh(): Saved {
  return {
    version: 1,
    playerName: randomName(),
    owned: [],
    seen: [],
    cubes: START_CUBES,
    correctTotal: 0,
    answeredTotal: 0,
    tutorialStep: 0,
    settings: { lite: false, flash: !reducedMotion, attrs: [...ATTRS], music: true, sfx: true },
    saveCode: randomCode(6),
    attrStats: {},
    pvpPlayed: 0,
    pvpWins: 0,
    party: [],
    updatedAt: Date.now(),
  };
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh();
    const s = JSON.parse(raw) as Saved;
    if (s.version !== 1) return fresh();
    const base = fresh();
    const merged = { ...base, ...s, settings: { ...base.settings, ...s.settings } };
    if (!merged.playerName || /^\d+$/.test(merged.playerName)) merged.playerName = base.playerName; // 예전 학번 기록은 이름으로 바꾼다
    merged.party = fixParty(merged.party ?? [], merged.owned);
    return merged;
  } catch {
    return fresh();
  }
}

let state: GameState = { ...load(), mode: 'field', enemyId: null, tutorialBattle: false, notice: null, net: 'offline', classInfo: null, matchId: null, enemyLevel: 1 };
const listeners = new Set<() => void>();

/** 저장할 부분만 꺼내기 */
export function savedPart(s: GameState = state): Saved {
  const { mode: _m, enemyId: _e, enemyLevel: _el, tutorialBattle: _t, notice: _n, net: _net, classInfo: _c, matchId: _mid, ...saved } = s;
  return saved;
}

/** 서버 저장 연결(3단계): 기록이 바뀔 때마다 불린다 */
let onSave: ((s: Saved) => void) | null = null;
export function setSaveHook(fn: ((s: Saved) => void) | null) {
  onSave = fn;
}

function persist() {
  state = { ...state, updatedAt: Date.now() };
  const saved = savedPart();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
  } catch {
    /* 저장이 막혀도 게임은 계속 */
  }
  onSave?.(saved);
}

/** 다른 기기의 기록으로 바꾸기 (이어하기 코드) */
export function replaceSave(saved: Saved) {
  const base = fresh();
  const clean: Saved = {
    ...base,
    ...saved,
    owned: Array.isArray(saved.owned) ? saved.owned : Object.values(saved.owned ?? {}),
    seen: Array.isArray(saved.seen) ? saved.seen : Object.values(saved.seen ?? {}),
    attrStats: saved.attrStats ?? {},
    party: Array.isArray(saved.party) ? saved.party : Object.values(saved.party ?? {}),
    settings: { ...base.settings, ...saved.settings, attrs: saved.settings?.attrs ?? base.settings.attrs },
  };
  delete (clean as Partial<Saved> & { owner?: string }).owner;
  state = { ...state, ...clean, mode: 'field', enemyId: null, tutorialBattle: false };
  persist();
  listeners.forEach((l) => l());
}

/** 실제로 야생에서 나올 속성: 수업 방에 들어가 있으면 선생님이 정한 속성 */
export function activeAttrs(s: GameState = state): Attr[] {
  const a = s.classInfo?.attrs?.length ? s.classInfo.attrs : s.settings.attrs;
  return a.length ? a : ATTRS;
}

export function recordAnswer(attr: Attr, correct: boolean) {
  setState((s) => {
    const [c, a] = s.attrStats[attr] ?? [0, 0];
    return { attrStats: { ...s.attrStats, [attr]: [c + (correct ? 1 : 0), a + 1] } };
  });
}

export function getState(): GameState {
  return state;
}

export function setState(patch: Partial<GameState> | ((s: GameState) => Partial<GameState>), save = true) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  if (save) persist();
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useGame<T>(select: (s: GameState) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}

// ---- 동작 ----

let uidCounter = Date.now();

export function addMonster(id: string, lv = 1) {
  const uid = `m${uidCounter++}`;
  setState((s) => {
    const owned = [...s.owned, { uid, id, caughtAt: Date.now(), lv, exp: 0 }];
    return { owned, seen: s.seen.includes(id) ? s.seen : [...s.seen, id], party: fixParty(s.party ?? [], owned, true) };
  });
  return uid;
}

/** 도감에 모은 서로 다른 종류 수 */
export const kindsCount = (s: GameState = state): number => new Set(s.owned.map((o) => o.id)).size;

/**
 * 팀 규칙에 맞게 고치기: 가진 몬스터만, 같은 종류는 하나만, 3마리까지.
 * fill 이 참이면 빈자리를 레벨 높은 순서로 채운다 (새로 잡았을 때, 처음 불러올 때)
 */
export function fixParty(party: string[], owned: Owned[], fill = false): string[] {
  const out: string[] = [];
  const kinds = new Set<string>();
  for (const uid of party) {
    const o = owned.find((x) => x.uid === uid);
    if (!o || kinds.has(o.id) || out.length >= TEAM_SIZE) continue;
    out.push(uid);
    kinds.add(o.id);
  }
  if (fill || out.length === 0) {
    for (const o of [...owned].sort((a, b) => (b.lv ?? 1) - (a.lv ?? 1))) {
      if (out.length >= TEAM_SIZE) break;
      if (kinds.has(o.id)) continue;
      out.push(o.uid);
      kinds.add(o.id);
    }
  }
  return out;
}

export function setParty(party: string[]) {
  setState((s) => ({ party: fixParty(party, s.owned) }));
}

export interface TeamMember {
  owned: Owned;
  monster: Monster;
  lv: number;
}

/** 내 전투 팀 (최대 3마리, 서로 다른 종류) */
export function myParty(s: GameState = state): TeamMember[] {
  return fixParty(s.party ?? [], s.owned)
    .map((uid) => s.owned.find((o) => o.uid === uid))
    .filter((o): o is Owned => !!o)
    .map((o) => ({ owned: o, monster: MONSTERS.find((m) => m.id === o.id)!, lv: o.lv ?? 1 }))
    .filter((t) => !!t.monster);
}

/** 경험치 주기. 레벨이 오르면 몇 레벨 올랐는지 돌려준다 */
export function grantExp(uid: string, amount: number): { lv: number; up: number } {
  let result = { lv: 1, up: 0 };
  setState((s) => ({
    owned: s.owned.map((o) => {
      if (o.uid !== uid) return o;
      let lv = o.lv ?? 1;
      let exp = (o.exp ?? 0) + amount;
      let up = 0;
      while (lv < MAX_LEVEL && exp >= expToNext(lv)) {
        exp -= expToNext(lv);
        lv++;
        up++;
      }
      if (lv >= MAX_LEVEL) exp = 0;
      result = { lv, up };
      return { ...o, lv, exp };
    }),
  }));
  return result;
}

export function markSeen(id: string) {
  setState((s) => (s.seen.includes(id) ? {} : { seen: [...s.seen, id] }));
}

export function notify(text: string, tone: 'info' | 'warn' = 'info') {
  setState({ notice: { text, tone, at: Date.now() } }, false);
}

/** 야생 몬스터 고르기: 섬의 속성 중 (수업 중이면) 선생님이 켠 속성만. 나올 속성이 없으면 null */
/** 바다(다리 위)에서만 나오는 몬스터: 순환해마, 괄호게, 꺽쇠악어, 범위고래, 제비문어 */
export const SEA_MONSTER_IDS = ['cycleseahorse', 'bracketcrab', 'anggator', 'rangewhale', 'lotoctopus'];

/** 등급별 출현 비율(일반 .7, 희귀 .25, 전설 .05)을 가중치로 한 마리 고른다 */
function pickByGrade(list: Monster[]): Monster | null {
  if (!list.length) return null;
  const total = list.reduce((a, m) => a + GRADE[m.grade].appearRate, 0);
  let r = Math.random() * total;
  for (const m of list) {
    r -= GRADE[m.grade].appearRate;
    if (r < 0) return m;
  }
  return list[list.length - 1];
}

/** 섬 풀숲: 섬의 속성 중 하나를 고른 뒤, 그 속성의 육지 몬스터 중에서 등급 비율로 고른다 */
export function rollWild(zoneAttrs: Attr[]): Monster | null {
  const enabled = activeAttrs();
  const land = (a: Attr) => MONSTERS.filter((m) => m.attr === a && !SEA_MONSTER_IDS.includes(m.id));
  const attrs = zoneAttrs.filter((a) => enabled.includes(a) && land(a).length > 0);
  if (!attrs.length) return null;
  const attr = attrs[Math.floor(Math.random() * attrs.length)];
  return pickByGrade(land(attr));
}

/** 바다 다리: 바다 몬스터 중 선생님이 켠 속성만 */
export function seaMonsters(): Monster[] {
  const enabled = activeAttrs();
  return MONSTERS.filter((m) => SEA_MONSTER_IDS.includes(m.id) && enabled.includes(m.attr));
}
export function rollSea(): Monster | null {
  return pickByGrade(seaMonsters());
}

/** 야생 몬스터 레벨: 내 팀 평균 레벨 근처 (−1 ~ +1) */
export function wildLevel(): number {
  const team = myParty();
  const avg = team.length ? team.reduce((a, t) => a + t.lv, 0) / team.length : 1;
  return Math.max(1, Math.min(MAX_LEVEL, Math.round(avg) + Math.floor(Math.random() * 3) - 1));
}

export function startEncounter(enemyId: string, tutorial = false, level = 1) {
  markSeen(enemyId);
  setState({ mode: 'encounter', enemyId, enemyLevel: tutorial ? 1 : level, tutorialBattle: tutorial }, false);
}

export function endBattle() {
  setState({ mode: 'field', enemyId: null, tutorialBattle: false }, false);
}

export function resetSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* 무시 */
  }
  state = { ...fresh(), mode: 'field', enemyId: null, tutorialBattle: false, notice: null, net: state.net, classInfo: state.classInfo, matchId: null, enemyLevel: 1 };
  persist();
  listeners.forEach((l) => l());
}

export { STARTER_ID };
