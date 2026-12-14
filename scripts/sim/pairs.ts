// 같은 등급이면서 상성 관계가 없는 몬스터 쌍의 1:1 승률 (실제 게임 공식 attackDamage 사용)
// 실행: node --experimental-strip-types scripts/sim/pairs.ts [정답률=0.7] [레벨=5]
import { MONSTERS, attackDamage, maxHp, typeBonus, type Monster } from '../../src/data/monsters.ts';
const P = Number(process.argv[2] ?? 0.7), LV = Number(process.argv[3] ?? 5), N = 2000;
let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
function duel(a: Monster, b: Monster) {
  let w = 0, rounds = 0;
  for (let i = 0; i < N; i++) {
    let ha = maxHp(a, LV), hb = maxHp(b, LV), t = 0;
    while (ha > 0 && hb > 0 && t < 60) {
      t++;
      const ca = rnd() < P, cb = rnd() < P;
      const aFirst = rnd() < 0.5;
      const va = !ca ? 'wrong' : cb && aFirst ? 'streak' : 'correct';
      const vb = !cb ? 'wrong' : ca && !aFirst ? 'streak' : 'correct';
      const da = attackDamage(a, b, va, LV), db = attackDamage(b, a, vb, LV);
      hb -= da; ha -= db; // 동시에 들어간다 (resolve.ts 와 같음)
    }
    rounds += t;
    if (ha > 0 && hb <= 0) w++; else if (ha <= 0 && hb <= 0) w += 0.5;
  }
  return { w: w / N, rounds: rounds / N };
}
const rows: { g: string; a: Monster; b: Monster; w: number; r: number }[] = [];
for (const g of ['일반', '희귀', '전설']) {
  const ms = MONSTERS.filter((m) => m.grade === g);
  for (let i = 0; i < ms.length; i++)
    for (let j = i + 1; j < ms.length; j++) {
      const a = ms[i], b = ms[j];
      if (typeBonus(a.attr, b.attr) || typeBonus(b.attr, a.attr)) continue;
      const { w, rounds } = duel(a, b);
      rows.push(w >= 0.5 ? { g, a, b, w, r: rounds } : { g, a: b, b: a, w: 1 - w, r: rounds });
    }
}
rows.sort((x, y) => y.w - x.w);
const s = (m: Monster) => `${m.name}(${m.stats.hp}/${m.stats.atk}/${m.stats.def}/${m.stats.spd})`;
console.log(`정답률 ${P * 100}%, Lv.${LV}, 쌍 ${rows.length}개 (각 ${N}판)`);
for (const lim of [0.8, 0.7, 0.6]) console.log(`  ${lim * 100}% 이상 한쪽 우세: ${rows.filter((r) => r.w >= lim).length}쌍`);
console.log('가장 치우친 쌍:');
for (const r of rows.slice(0, 15)) console.log(`  [${r.g}] ${s(r.a)} > ${s(r.b)}  ${(r.w * 100).toFixed(0)}%  (평균 ${r.r.toFixed(1)}라운드)`);
