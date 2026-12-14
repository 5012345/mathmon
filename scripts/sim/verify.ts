// 조정안 검증: 새 난수로 3:3 팀 승률, 상성 없는 1:1, 야생 전투를 조정 전·후로 비교한다 (게임에는 반영하지 않음)
// 실행: node --experimental-strip-types scripts/sim/verify.ts '<조정안 JSON>'
import { MONSTERS, attackDamage, counterDamage, maxHp, typeBonus, type Monster } from '../../src/data/monsters.ts';
import { teamLeague, reseed, applyOverride } from './team3.ts';
const ORIG = MONSTERS.map((m) => ({ ...m.stats }));
const restore = () => MONSTERS.forEach((m, i) => (m.stats = { ...ORIG[i] }));
let s = 99;
const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
function pairs(p: number) {
  const out: number[] = [];
  let worst = { t: '', w: 0 };
  for (const g of ['일반', '희귀', '전설']) {
    const ms = MONSTERS.filter((m) => m.grade === g);
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
      const a = ms[i], b = ms[j];
      if (typeBonus(a.attr, b.attr) || typeBonus(b.attr, a.attr)) continue;
      let w = 0;
      for (let k = 0; k < 3000; k++) {
        let ha = maxHp(a, 5), hb = maxHp(b, 5);
        for (let t = 0; t < 60 && ha > 0 && hb > 0; t++) {
          const ca = r() < p, cb = r() < p, f = r() < 0.5;
          hb -= attackDamage(a, b, !ca ? 'wrong' : cb && f ? 'streak' : 'correct', 5);
          ha -= attackDamage(b, a, !cb ? 'wrong' : ca && !f ? 'streak' : 'correct', 5);
        }
        w += ha > 0 && hb <= 0 ? 1 : ha <= 0 && hb <= 0 ? 0.5 : 0;
      }
      w = Math.max(w / 3000, 1 - w / 3000);
      out.push(w);
      if (w > worst.w) worst = { t: `${a.name}·${b.name}`, w };
    }
  }
  return { n70: out.filter((x) => x >= 0.7).length, n65: out.filter((x) => x >= 0.65).length, worst };
}
function wild(p: number) {
  // 학생 팀(Lv.5) 대 야생 몬스터 1마리, 등급별 평균 문제 수와 받는 데미지
  const res: string[] = [];
  for (const [g, elv] of [['일반', 4], ['희귀', 5], ['전설', 6]] as const) {
    const es = MONSTERS.filter((m) => m.grade === g);
    let turns = 0, dmg = 0;
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const me = MONSTERS[Math.floor(r() * MONSTERS.length)], e = es[Math.floor(r() * es.length)];
      let eh = maxHp(e, elv), t = 0;
      while (eh > 0 && t < 40) { t++; eh -= attackDamage(me, e, r() < p ? 'correct' : 'wrong', 5); if (eh > 0) dmg += counterDamage(e, me, elv); }
      turns += t;
    }
    res.push(`${g} 문제 ${(turns / N).toFixed(1)}개·데미지 ${(dmg / N).toFixed(0)}`);
  }
  return res.join(' / ');
}
function report(label: string) {
  console.log(`\n## ${label}`);
  for (const p of [0.7, 0.9]) {
    reseed(4242);
    const t = teamLeague(p, 120000);
    const line = ['일반', '희귀', '전설'].map((g) => {
      const ws = t.filter((x) => x.m.grade === g).sort((a, b) => b.w - a.w);
      return `${g} ${(ws.at(-1)!.w * 100).toFixed(0)}~${(ws[0].w * 100).toFixed(0)}% (최저 ${ws.at(-1)!.m.name}, 최고 ${ws[0].m.name})`;
    });
    const pr = pairs(p);
    s = 99;
    console.log(`정답률 ${p * 100}% | 3:3 팀 승률 범위: ${line.join(' · ')}`);
    console.log(`           | 상성 없는 1:1: 70% 이상 ${pr.n70}쌍, 65% 이상 ${pr.n65}쌍, 최대 ${pr.worst.t} ${(pr.worst.w * 100).toFixed(0)}%`);
    console.log(`           | 야생 전투: ${wild(p)}`);
  }
}
report('지금 능력치');
applyOverride(JSON.parse(process.argv[2]));
report('조정안');
restore();
