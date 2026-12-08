// 조이스틱과 키보드가 함께 쓰는 이동 입력 (React 렌더링 없이 매 프레임 읽는다)

export const moveInput = {
  stick: { x: 0, y: 0 }, // 조이스틱: x 오른쪽 +, y 아래쪽 +, 길이 0~1
  keys: new Set<string>(),
};

/** 현재 이동 방향 (화면 기준). x 오른쪽 +, up 위쪽 + */
export function readMove(): { x: number; up: number } {
  let x = moveInput.stick.x;
  let up = -moveInput.stick.y;
  const k = moveInput.keys;
  if (k.has('ArrowLeft') || k.has('KeyA')) x -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) x += 1;
  if (k.has('ArrowUp') || k.has('KeyW')) up += 1;
  if (k.has('ArrowDown') || k.has('KeyS')) up -= 1;
  const len = Math.hypot(x, up);
  if (len > 1) {
    x /= len;
    up /= len;
  }
  return { x, up };
}

export function attachKeyboard(): () => void {
  const down = (e: KeyboardEvent) => moveInput.keys.add(e.code);
  const up = (e: KeyboardEvent) => moveInput.keys.delete(e.code);
  const clear = () => moveInput.keys.clear();
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', clear);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', clear);
  };
}
