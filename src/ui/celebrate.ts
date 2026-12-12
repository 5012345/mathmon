import confetti from 'canvas-confetti';
import { getState } from '../game/store';

/**
 * 축하 효과 (canvas-confetti).
 * - capture: 수리 큐브 색(보라·흰색·노랑)이 잡힌 몬스터 자리에서 터진다
 * - levelup: 금색 조각이 내 몬스터 자리에서 위로 솟는다
 * - pvpWin: 화면 양쪽 아래에서 대포처럼 쏜다
 * 기기에서 '동작 줄이기'를 켜면 나오지 않고, 가벼운 모드에서는 조각 수를 절반으로 줄인다.
 */
export type CelebrateKind = 'capture' | 'levelup' | 'pvpWin';

const CUBE_COLORS = ['#7c5cff', '#a990ff', '#ffffff', '#facc15'];
const GOLD_COLORS = ['#facc15', '#f59e0b', '#fde68a', '#ffffff'];
const WIN_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#ffffff'];

function reduced() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function celebrate(kind: CelebrateKind, delayMs = 0) {
  if (reduced()) return;
  const scale = getState().settings.lite ? 0.5 : 1;
  const n = (count: number) => Math.max(10, Math.round(count * scale));
  const base = { disableForReducedMotion: true, ticks: 170, zIndex: 60, scalar: 1.1 } as const;

  const fire = () => {
    if (kind === 'capture') {
      // 상대 몬스터 자리(화면 오른쪽 위)
      confetti({ ...base, particleCount: n(80), spread: 75, startVelocity: 38, origin: { x: 0.82, y: 0.3 }, colors: CUBE_COLORS });
    } else if (kind === 'levelup') {
      // 내 몬스터 자리(화면 왼쪽 아래)에서 위로
      confetti({ ...base, particleCount: n(60), angle: 75, spread: 50, startVelocity: 48, gravity: 0.9, origin: { x: 0.18, y: 0.75 }, colors: GOLD_COLORS, shapes: ['star'] });
    } else {
      confetti({ ...base, particleCount: n(70), angle: 60, spread: 60, startVelocity: 55, origin: { x: 0, y: 0.85 }, colors: WIN_COLORS });
      confetti({ ...base, particleCount: n(70), angle: 120, spread: 60, startVelocity: 55, origin: { x: 1, y: 0.85 }, colors: WIN_COLORS });
    }
  };
  if (delayMs > 0) setTimeout(fire, delayMs);
  else fire();
}
