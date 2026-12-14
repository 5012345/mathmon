// 레벨 차이에 따른 승률: 높은 레벨 쪽의 승률 (실제 공식 attackDamage·maxHp 사용)
// 1:1 = 같은 등급·상성 없는 쌍 전부를 양쪽 방향으로 평균 (몬스터 차이를 상쇄)
// 3:3 = 일반+희귀+전설 팀, 한쪽 팀 전체가 d레벨 높음, 상성 불리 시 교체 전략
// 실행: node --experimental-strip-types scripts/sim/levels.ts
import { MONSTERS, attackDamage, maxHp, typeBonus, type Monster } from '../../src/data/monsters.ts';
let s = 31;
const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);

function duel(a: Monster, la: number, b: Monster, lb: number, p: number) {
  let ha = maxHp(a, la), hb = maxHp(b, lb);
  for (let t = 0; t < 80 && ha > 0 && hb > 0; t++) {
    const ca = r() < p, cb = r() < p, f = r() < 0.5;
    hb -= attackDamage(a, b, !ca ? 'wrong' : cb && f ? 'streak' : 'correct', la);
    ha -= attackDamage(b, a, !cb ? 'wrong' : ca && !f ? 'streak' : 'correct', lb);
  }
  return ha > 0 && hb <= 0 ? 1 : ha <= 0 && hb <= 0 ? 0.5 : 0;
}
const pairs: [Monster, Monster][] = [];
for (const g of ['일반', '희귀', '전설']) {
  const ms = MONSTERS.filter((m) => m.grade === g);
  for (const a of ms) for (const b of ms) if (a !== b && !typeBonus(a.attr, b.attr) && !typeBonus(b.attr, a.attr)) pairs.push([a, b]);
}
export function one(base: number, d: number, p: number, N = 300) {
  let w = 0, n = 0;
  for (const [a, b] of pairs) for (let i = 0; i < N; i++) { w += duel(a, base + d, b, base, p); n++; }
  return w / n;
}

const score = (me: Monster, lm: number, op: Monster, lo: number) =>
  attackDamage(me, op, 'correct', lm) / maxHp(op, lo) - attackDamage(op, me, 'correct', lo) / maxHp(me, lm);
export function team(base: number, d: number, p: number, N = 40000) {
  const g = (x: string) => MONSTERS.filter((m) => m.grade === x);
  const C = g('일반'), R = g('희귀'), L = g('전설');
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  let W = 0;
  for (let i = 0; i < N; i++) {
    const A = [pick(C), pick(R), pick(L)], B = [pick(C), pick(R), pick(L)];
    const LA = base + d, LB = base;
    const hA = A.map((m) => maxHp(m, LA)), hB = B.map((m) => maxHp(m, LB));
    const best = (T: Monster[], H: number[], lt: number, op: Monster, lo: number) => {
      let bi = -1, bs = -1e9;
      T.forEach((m, k) => { if (H[k] > 0) { const v = score(m, lt, op, lo); if (v > bs) { bs = v; bi = k; } } });
      return bi;
    };
    let a = 0, b = 0, res = 0.5;
    for (let t = 0; t < 120; t++) {
      const wa = typeBonus(B[b].attr, A[a].attr) ? best(A, hA, LA, B[b], LB) : a;
      const wb = typeBonus(A[a].attr, B[b].attr) ? best(B, hB, LB, A[a], LA) : b;
      const sa = wa !== a && score(A[wa], LA, B[b], LB) > score(A[a], LA, B[b], LB) + 0.15;
      const sb = wb !== b && score(B[wb], LB, A[a], LA) > score(B[b], LB, A[a], LA) + 0.15;
      if (sa) a = wa;
      if (sb) b = wb;
      const ca = !sa && r() < p, cb = !sb && r() < p, f = r() < 0.5;
      const va = sa ? 'switch' : !ca ? 'wrong' : cb && f ? 'streak' : 'correct';
      const vb = sb ? 'switch' : !cb ? 'wrong' : ca && !f ? 'streak' : 'correct';
      const da = attackDamage(A[a], B[b], va, LA), db = attackDamage(B[b], A[a], vb, LB);
      hB[b] = Math.max(0, hB[b] - da); hA[a] = Math.max(0, hA[a] - db);
      if (hA[a] === 0) a = best(A, hA, LA, B[b], LB);
      if (hB[b] === 0) b = best(B, hB, LB, a >= 0 ? A[a] : A[0], LA);
      if (a < 0 || b < 0) { res = a < 0 && b < 0 ? 0.5 : a < 0 ? 0 : 1; break; }
    }
    W += res;
  }
  return W / N;
}

if (import.meta.url === `file://${process.argv[1]}`) {
const pct = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(4);
for (const base of [5, 10]) {
  console.log(`\n기준 Lv.${base} (낮은 쪽) — 높은 쪽 승률`);
  console.log('레벨 차   1:1(70%)  1:1(90%)  3:3(70%)  3:3(90%)');
  for (const d of [0, 1, 2, 3, 4, 5, 6, 8, 10]) {
    console.log(`  +${String(d).padEnd(3)}    ${pct(one(base, d, 0.7))}      ${pct(one(base, d, 0.9))}      ${pct(team(base, d, 0.7))}      ${pct(team(base, d, 0.9))}`);
  }
}
}
