import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

/** 초당 프레임 수를 재서 화면 구석의 글자에 바로 쓴다 (React 렌더링 없이) */
export default function FpsMeter({ target }: { target: React.RefObject<HTMLSpanElement | null> }) {
  const frames = useRef(0);
  const since = useRef(performance.now());
  useFrame(() => {
    frames.current++;
    const now = performance.now();
    const span = now - since.current;
    if (span >= 500) {
      const fps = Math.round((frames.current * 1000) / span);
      const el = target.current;
      if (el) {
        el.textContent = `${fps} FPS`;
        el.style.color = fps >= 30 ? '#0b6b4f' : '#c0262c';
      }
      frames.current = 0;
      since.current = now;
    }
  });
  return null;
}
