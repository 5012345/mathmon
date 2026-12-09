// 대전에서 레벨 차이를 줄여 반영하는 방법 비교 (높은 쪽 승률). 실제 차이 d → 대전에서 반영되는 차이 f(d)
// 레벨당 상승은 그대로 10%: 반영 차이가 소수이면 그만큼만 오른다 (예: 0.5 = 5%)
import { one, team } from './levels.ts';
const RULES: [string, (d: number) => number][] = [
  ['지금 (그대로)', (d) => d],
  ['2번: 최대 2', (d) => Math.min(d, 2)],
  ['최대 1', (d) => Math.min(d, 1)],
  ['절반, 최대 2', (d) => Math.min(d / 2, 2)],
];
const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
for (const base of [5, 10]) {
  console.log(`\n기준 Lv.${base} — 높은 쪽 승률 (1:1 / 3:3, 정답률 80%)`);
  const ds = [1, 2, 3, 5, 10];
  console.log('방법'.padEnd(14) + ds.map((d) => `+${d}`.padEnd(12)).join(''));
  for (const [name, f] of RULES) {
    const cells = ds.map((d) => `${pct(one(base, f(d), 0.8, 200))}/${pct(team(base, f(d), 0.8, 20000))}`.padEnd(12));
    console.log(name.padEnd(14) + cells.join(''));
  }
}
