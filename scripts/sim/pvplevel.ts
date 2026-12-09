// PvP 레벨 보정(pvpLevel) 검증: 팀 평균 레벨 차에 따른 높은 쪽 승률. 대전은 모두 Lv.1 기준 + 보너스.
// 실행: node --experimental-strip-types scripts/sim/pvplevel.ts
import { pvpLevel } from '../../src/data/monsters.ts';
import { one, team } from './levels.ts';
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
for (const gap of [1, 2, 5, 30]) {
  const d = pvpLevel(1 + gap, 1) - 1;
  const rows = [0.6, 0.8, 0.95].map((p) => `정답률 ${p * 100}%: ${pct(one(1, d, p, 400))} / ${pct(team(1, d, p, 40000))}`);
  console.log(`평균 레벨 차 ${gap}: ${rows.join('  ')}`);
}
