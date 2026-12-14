// 3:3 팀 대전 시뮬레이션 (resolve.ts 규칙: 동시 공격, 먼저 정답 120%, 오답 50%, '몬스터 변경'은 그 라운드 공격 안 함)
// 팀 = 일반 1 + 희귀 1 + 전설 1 (양쪽 같은 구성) → 같은 자리 몬스터끼리 기여도를 비교할 수 있다.
// 학생 전략: 상대에게 상성 불리면(상대만 +3) 더 나은 몬스터가 있을 때 교체, 쓰러지면 상대에게 가장 센 몬스터를 내보냄.
// 실행: node --experimental-strip-types scripts/sim/team3.ts [정답률] [판 수] [STATS JSON 덮어쓰기]
import { MONSTERS, attackDamage, maxHp, typeBonus, type Monster } from '../../src/data/monsters.ts';

export function applyOverride(o: Record<string, number[]>) {
  for (const m of MONSTERS) if (o[m.id]) { const [hp, atk, def, spd] = o[m.id]; m.stats = { hp, atk, def, spd }; }
}
let seed = 23;
export const reseed = (v: number) => { seed = v; };
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const LV = 5;
const score = (me: Monster, op: Monster) => attackDamage(me, op, 'correct', LV) / maxHp(op, LV) - attackDamage(op, me, 'correct', LV) / maxHp(me, LV);

function battle(A: Monster[], B: Monster[], p: number): number {
  const hpA = A.map((m) => maxHp(m, LV)), hpB = B.map((m) => maxHp(m, LV));
  const best = (team: Monster[], hp: number[], op: Monster) => {
    let bi = -1, bs = -1e9;
    team.forEach((m, i) => { if (hp[i] > 0 && score(m, op) > bs) { bs = score(m, op); bi = i; } });
    return bi;
  };
  let a = 0, b = 0;
  for (let r = 0; r < 80; r++) {
    // 교체 판단: 지금 몬스터가 상대에게 상성 불리하고, 더 나은 몬스터가 있으면 교체
    const wantA = typeBonus(B[b].attr, A[a].attr) > 0 ? best(A, hpA, B[b]) : a;
    const wantB = typeBonus(A[a].attr, B[b].attr) > 0 ? best(B, hpB, A[a]) : b;
    const sa = wantA !== a && score(A[wantA], B[b]) > score(A[a], B[b]) + 0.15;
    const sb = wantB !== b && score(B[wantB], A[a]) > score(B[b], A[a]) + 0.15;
    if (sa) a = wantA;
    if (sb) b = wantB;
    const ca = !sa && rnd() < p, cb = !sb && rnd() < p, aFirst = rnd() < 0.5;
    const va = sa ? 'switch' : !ca ? 'wrong' : cb && aFirst ? 'streak' : 'correct';
    const vb = sb ? 'switch' : !cb ? 'wrong' : ca && !aFirst ? 'streak' : 'correct';
    const da = attackDamage(A[a], B[b], va, LV), db = attackDamage(B[b], A[a], vb, LV);
    hpB[b] = Math.max(0, hpB[b] - da);
    hpA[a] = Math.max(0, hpA[a] - db);
    if (hpA[a] === 0) a = best(A, hpA, B[b]);
    if (hpB[b] === 0) b = best(B, hpB, a >= 0 ? A[a] : A[0]);
    if (a < 0 || b < 0) return a < 0 && b < 0 ? 0.5 : a < 0 ? 0 : 1;
  }
  return 0.5;
}

export function teamLeague(p: number, N: number) {
  const g = (x: string) => MONSTERS.filter((m) => m.grade === x);
  const C = g('일반'), R = g('희귀'), L = g('전설');
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const tally = new Map<string, { w: number; n: number }>();
  for (const m of MONSTERS) tally.set(m.id, { w: 0, n: 0 });
  for (let i = 0; i < N; i++) {
    const A = [pick(C), pick(R), pick(L)], B = [pick(C), pick(R), pick(L)];
    // 서로 같은 몬스터면 비교가 안 되므로 다시 뽑기
    if (A.some((m, k) => m === B[k])) { i--; continue; }
    const w = battle(A, B, p);
    for (const m of A) { const t = tally.get(m.id)!; t.w += w; t.n++; }
    for (const m of B) { const t = tally.get(m.id)!; t.w += 1 - w; t.n++; }
  }
  return MONSTERS.map((m) => ({ m, w: tally.get(m.id)!.w / tally.get(m.id)!.n }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const p = Number(process.argv[2] ?? 0.7), N = Number(process.argv[3] ?? 60000);
  if (process.argv[4]) applyOverride(JSON.parse(process.argv[4]));
  const res = teamLeague(p, N);
  console.log(`3:3 팀 대전 (일반+희귀+전설, Lv.5, 정답률 ${p * 100}%, ${N}판) — 그 몬스터가 들어간 팀의 승률`);
  for (const g of ['일반', '희귀', '전설']) {
    const rows = res.filter((r) => r.m.grade === g).sort((x, y) => y.w - x.w);
    console.log(`  ${g}: ` + rows.map((r) => `${r.m.name} ${(r.w * 100).toFixed(0)}%`).join(', '));
  }
}
