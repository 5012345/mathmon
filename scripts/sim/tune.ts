// 능력치 미세 조정 탐색 (게임에는 반영하지 않음). 등급 합계 유지, 한 번에 2·4점 이동, 원래 값에서 ±8 이내.
// 목표: 3:3 팀 승률이 모든 몬스터 43~57% 안, 상성 없는 같은 등급 1:1이 정답률 90%에서도 68% 이하.
import { MONSTERS, attackDamage, maxHp, typeBonus, GRADE, type Monster } from '../../src/data/monsters.ts';
import { teamLeague, reseed } from './team3.ts';

const ORIG = new Map(MONSTERS.map((m) => [m.id, { ...m.stats }]));
const KEYS = ['hp', 'atk', 'def', 'spd'] as const;
const CAND = (process.argv[2] ?? 'dicecat,gatherbee,interceptmole,eraseraccoon,tridol,dodori,mijimong,paraturtle,anggator,expandgolem,twineagle,lotoctopus,magicfox').split(',');

let s2 = 5;
const r2 = () => ((s2 = (s2 * 1103515245 + 12345) % 2147483648) / 2147483648);
function duel(a: Monster, b: Monster, p: number, N: number) {
  let w = 0;
  for (let i = 0; i < N; i++) {
    let ha = maxHp(a, 5), hb = maxHp(b, 5);
    for (let t = 0; t < 60 && ha > 0 && hb > 0; t++) {
      const ca = r2() < p, cb = r2() < p, f = r2() < 0.5;
      hb -= attackDamage(a, b, !ca ? 'wrong' : cb && f ? 'streak' : 'correct', 5);
      ha -= attackDamage(b, a, !cb ? 'wrong' : ca && !f ? 'streak' : 'correct', 5);
    }
    w += ha > 0 && hb <= 0 ? 1 : ha <= 0 && hb <= 0 ? 0.5 : 0;
  }
  return w / N;
}
function pairWorst(p: number, N: number) {
  const out: { a: Monster; b: Monster; w: number }[] = [];
  for (const g of ['일반', '희귀', '전설']) {
    const ms = MONSTERS.filter((m) => m.grade === g);
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
      const a = ms[i], b = ms[j];
      if (typeBonus(a.attr, b.attr) || typeBonus(b.attr, a.attr)) continue;
      s2 = 5;
      const w = duel(a, b, p, N);
      out.push(w >= 0.5 ? { a, b, w } : { a: b, b: a, w: 1 - w });
    }
  }
  return out.sort((x, y) => y.w - x.w);
}
function cost(N = 30000, NP = 800) {
  let J = 0;
  for (const p of [0.7, 0.9]) {
    reseed(23);
    for (const r of teamLeague(p, N)) J += 100 * Math.max(0, Math.abs(r.w - 0.5) - 0.07) ** 2;
  }
  for (const r of pairWorst(0.9, NP)) J += 100 * Math.max(0, r.w - 0.68) ** 2;
  let moved = 0;
  for (const m of MONSTERS) for (const k of KEYS) moved += Math.abs(m.stats[k] - ORIG.get(m.id)![k]);
  return J + 0.0004 * moved;
}

let cur = cost();
console.log('시작 비용', cur.toFixed(4));
for (let round = 1; round <= Number(process.argv[3] ?? 8); round++) {
  let best: { id: string; from: string; to: string; d: number; c: number } | null = null;
  for (const id of CAND) {
    const m = MONSTERS.find((x) => x.id === id)!;
    for (const from of KEYS) for (const to of KEYS) for (const d of [2, 4]) {
      if (from === to) continue;
      const o = ORIG.get(id)!;
      const nf = m.stats[from] - d, nt = m.stats[to] + d;
      if (nf < 15 || nt > 55 || Math.abs(nf - o[from]) > 8 || Math.abs(nt - o[to]) > 8) continue;
      m.stats[from] = nf; m.stats[to] = nt;
      const c = cost();
      m.stats[from] += d; m.stats[to] -= d;
      if (!best || c < best.c) best = { id, from, to, d, c };
    }
  }
  if (!best || best.c >= cur - 0.0005) { console.log(`${round}회: 더 나아지는 이동 없음`); break; }
  const m = MONSTERS.find((x) => x.id === best!.id)!;
  m.stats[best.from as 'hp'] -= best.d; m.stats[best.to as 'hp'] += best.d;
  cur = best.c;
  console.log(`${round}회: ${m.name} ${best.from} → ${best.to} ${best.d}점  비용 ${cur.toFixed(4)}`);
}
for (const m of MONSTERS) { const t = m.stats.hp + m.stats.atk + m.stats.def + m.stats.spd; if (t !== GRADE[m.grade].statTotal) throw new Error(m.name); }
const changed: Record<string, number[]> = {};
for (const m of MONSTERS) { const o = ORIG.get(m.id)!; if (KEYS.some((k) => o[k] !== m.stats[k])) changed[m.id] = KEYS.map((k) => m.stats[k]); }
console.log('RESULT ' + JSON.stringify(changed));
