import { useEffect, useRef, useState } from 'react';
import { moveInput } from './input';

const RADIUS = 56; // 조이스틱이 움직이는 반지름(px)

/** 왼쪽 아래 가상 조이스틱. 터치와 마우스 모두 지원 */
export default function Joystick() {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const update = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let dx = clientX - (r.left + r.width / 2);
    let dy = clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS;
      dy = (dy / len) * RADIUS;
    }
    setKnob({ x: dx, y: dy });
    moveInput.stick.x = dx / RADIUS;
    moveInput.stick.y = dy / RADIUS;
  };

  // 화면이 바뀌어 조이스틱이 사라질 때 손을 뗀 것으로 처리 (전투 뒤 저절로 걷는 문제 방지)
  useEffect(
    () => () => {
      moveInput.stick.x = 0;
      moveInput.stick.y = 0;
    },
    [],
  );

  const release = () => {
    pointerId.current = null;
    setKnob({ x: 0, y: 0 });
    moveInput.stick.x = 0;
    moveInput.stick.y = 0;
  };

  return (
    <div
      ref={baseRef}
      aria-label="이동 조이스틱"
      role="application"
      className="absolute bottom-6 left-6 h-36 w-36 rounded-full border-4 border-white/80 bg-white/30 backdrop-blur-sm"
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        pointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerId.current === e.pointerId) update(e.clientX, e.clientY);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div
        className="absolute left-1/2 top-1/2 h-16 w-16 rounded-full bg-white shadow-md"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}
