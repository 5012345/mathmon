// 방어·속도 반영 전후 전투 균형 시뮬레이션
// 실행: node --experimental-strip-types scripts/sim/balance.ts
import { MONSTERS, GRADE, typeBonus, levelFactor, maxHp, type Monster } from '../../src/data/monsters.ts';

type Rule = { name: string; defNeutral: number; defSlope: number; dodgePer: number; dodgeCap: number; pvpOrder: boolean; useDef: boolean; useSpd: boolean; spdPer?: number; spdCap?: number };
const OLD: Rule = { name: '지금', defNeutral: 30, defSlope: 0, dodgePer: 0, dodgeCap: 0, pvpOrder: false, useDef: false, useSpd: false };
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')).map(([k, v]) => [k, Number(v)]));
const NEW: Rule = { name: '방어·속도', defNeutral: 30, defSlope: args.slope ?? 150, dodgePer: 1e9, dodgeCap: 0, pvpOrder: false, useDef: true, useSpd: true, spdPer: args.sp ?? 0.01, spdCap: args.sc ?? 0.2 };

// 능력치 조정안 (등급 합계 유지): node ... tweak=1  ※ 12월 9일 이 값들을 monsters.ts 에 반영했다
const TWEAK: Record<string, [number, number, number, number]> = {
  mijimong: [28, 24, 18, 30],
  angsparrow: [22, 25, 15, 38],
  bracketcrab: [27, 26, 32, 15],
  interceptmole: [32, 35, 36, 27],
  squarefort: [55, 38, 52, 15],
  rhombutterfly: [23, 25, 20, 32],
  dodori: [32, 21, 27, 20],
  likelotus: [32, 21, 27, 20],
  paraturtle: [42, 28, 42, 18],
  gatherbee: [30, 35, 20, 45],
  anggator: [35, 42, 35, 18],
  dicecat: [36, 48, 26, 50],
  twineagle: [38, 50, 30, 42],
};
if (args.tweak) for (const m of MONSTERS) if (TWEAK[m.id]) { const [hp, atk, def, spd] = TWEAK[m.id]; m.stats = { hp, atk, def, spd }; }
for (const m of MONSTERS) { const t = m.stats.hp + m.stats.atk + m.stats.def + m.stats.spd; if (t !== GRADE[m.grade].statTotal) throw new Error(`${m.name} 합계 ${t}`); }
const RATE = { streak: 1.2, correct: 1, wrong: 0.5 } as const;
const defMul = (r: Rule, d: Monster) => (r.useDef ? 1 + (r.defNeutral - d.stats.def) / r.defSlope : 1);
// 속도: 상대보다 빠르면 속도 차 1마다 spdPer 만큼 데미지 증가 (최대 spdCap)
const spdMul = (r: Rule, a: Monster, d: Monster) => (r.spdPer ? 1 + Math.min(r.spdCap ?? 0, Math.max(0, (a.stats.spd - d.stats.spd) * r.spdPer)) : 1);
const atk = (r: Rule, a: Monster, d: Monster, v: keyof typeof RATE, lv: number) =>
  Math.max(1, Math.round((a.stats.atk * levelFactor(lv) + typeBonus(a.attr, d.attr) + GRADE[a.grade].bonus) * RATE[v] * defMul(r, d) * spdMul(r, a, d)));
const counter = (r: Rule, e: Monster, me: Monster, lv: number) =>
  Math.max(1, Math.round((Math.round(e.stats.atk * levelFactor(lv) * 0.5) + typeBonus(e.attr, me.attr) + GRADE[e.grade].bonus) * defMul(r, me) * spdMul(r, e, me)));
const dodge = (r: Rule, me: Monster, e: Monster) => (r.useSpd ? Math.min(r.dodgeCap, Math.max(0, (me.stats.spd - e.stats.spd) / r.dodgePer)) : 0);

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const byGrade = (g: string) => MONSTERS.filter((m) => m.grade === g);

// 야생 전투: 학생 팀 3마리(같은 레벨) vs 야생 1마리. 매 턴 문제 1개(정답률 p), 살아 있으면 반격
function wild(r: Rule, grade: string, p: number, myLv: number, enemyLv: number, N = 20000) {
  let turns = 0, taken = 0, faints = 0, wipes = 0;
  for (let i = 0; i < N; i++) {
    const team = [pick(MONSTERS.filter((m) => m.grade !== '전설')), pick(MONSTERS.filter((m) => m.grade === '일반')), pick(MONSTERS)];
    const hp = team.map((m) => maxHp(m, myLv));
    const e = pick(byGrade(grade));
    let ehp = maxHp(e, enemyLv), k = 0, t = 0;
    while (ehp > 0 && k < 3 && t < 40) {
      t++;
      ehp -= atk(r, team[k], e, rnd() < p ? 'correct' : 'wrong', myLv);
      if (ehp <= 0) break;
      if (rnd() < dodge(r, team[k], e)) continue;
      const d = counter(r, e, team[k], enemyLv);
      taken += Math.min(d, hp[k]);
      hp[k] -= d;
      if (hp[k] <= 0) { faints++; k++; }
    }
    turns += t;
    if (k >= 3) wipes++;
  }
  return { turns: turns / N, taken: taken / N, faints: faints / N, wipes: wipes / N };
}

// 대전: 몬스터 1:1, 같은 레벨, 두 학생 정답률 같음. 동시 공격(지금) / 속도 순서(새 규칙)
function duel(r: Rule, a: Monster, b: Monster, p: number, N = 400) {
  let wa = 0;
  for (let i = 0; i < N; i++) {
    let ha = maxHp(a, 5), hb = maxHp(b, 5);
    for (let t = 0; t < 60 && ha > 0 && hb > 0; t++) {
      const ca = rnd() < p, cb = rnd() < p;
      const va = !ca ? 'wrong' : cb && rnd() < 0.5 ? 'streak' : 'correct';
      const vb = !cb ? 'wrong' : ca && va !== 'streak' ? 'streak' : 'correct';
      const da = atk(r, a, b, va, 5), db = atk(r, b, a, vb, 5);
      if (r.pvpOrder && a.stats.spd !== b.stats.spd) {
        if (a.stats.spd > b.stats.spd) { hb -= da; if (hb > 0) ha -= db; }
        else { ha -= db; if (ha > 0) hb -= da; }
      } else { ha -= db; hb -= da; }
    }
    if (ha > 0 && hb <= 0) wa++;
    else if (ha <= 0 && hb <= 0) wa += 0.5;
  }
  return wa / N;
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(4);
for (const r of args.only ? [NEW] : [OLD, NEW]) {
  console.log(`\n=== ${r.name} 규칙 ===`);
  console.log('야생 전투 (팀 Lv.5, 정답률 60%/85%): 평균 문제 수 · 받은 데미지 · 쓰러진 내 몬스터 · 전멸');
  for (const [g, elv] of [['일반', 4], ['희귀', 5], ['전설', 6]] as const)
    for (const p of [0.6, 0.85]) {
      const s = wild(r, g, p, 5, elv);
      console.log(`  ${g} Lv.${elv} 정답률 ${pct(p)}: 문제 ${s.turns.toFixed(1)}개 · 데미지 ${s.taken.toFixed(0)} · 쓰러짐 ${s.faints.toFixed(2)}마리 · 전멸 ${pct(s.wipes)}`);
    }
  // 대전 1:1 리그 (같은 등급끼리, 상성 무시 위해 모든 상대 평균)
  console.log('대전 1:1 승률 (Lv.5, 정답률 70%, 같은 등급 상대 평균)');
  for (const g of ['일반', '희귀', '전설']) {
    const ms = byGrade(g);
    const rows = ms.map((a) => ({ a, w: ms.filter((b) => b !== a).reduce((s, b) => s + duel(r, a, b, 0.7), 0) / (ms.length - 1) }));
    rows.sort((x, y) => y.w - x.w);
    console.log(`  ${g}: ` + rows.map((x) => `${x.a.name}(방${x.a.stats.def}/속${x.a.stats.spd}) ${pct(x.w)}`).join(', '));
  }
}
