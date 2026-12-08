// 문제 그림 (수직선 · SVG · 학습지에서 잘라 낸 도형 그림). 문제 칸에는 작게 보여 주고, 누르면 화면 가운데에 크게 띄운다. 다시 누르면 닫힌다.
// 나중에 도형 문제도 같은 상자(FigureBox)를 쓴다.

import { useEffect, useState } from 'react';
import MathText from './MathText';

/** 수직선 한 줄: 경계값 p(표시 글자), 포함 여부, 방향, 눈금 3개(없으면 경계값 하나만), 보기 번호 */
export interface NumberLineSpec {
  p: string;
  closed: boolean;
  dir: 'left' | 'right';
  ticks?: string[] | null;
  label?: string;
}

/** svg: 좌표평면·도형처럼 미리 만들어 둔 그림 (문제은행 생성 스크립트가 만든 SVG 문자열) */
/** img: public/ 아래 그림 파일 (예: figs/tri/a01.webp — 학습지 도형 그림) */
export type Figure = { type: 'numberline'; lines: NumberLineSpec[] } | { type: 'svg'; svg: string } | { type: 'img'; src: string };

const RAY = '#e11d48';

function NumberLine({ spec, big }: { spec: NumberLineSpec; big: boolean }) {
  const ticks = spec.ticks?.length ? spec.ticks : [spec.p];
  // 눈금 위치(%): 3개면 25 · 50 · 75, 1개면 가운데
  const pos = ticks.length === 1 ? [50] : ticks.map((_, i) => 25 + (50 * i) / (ticks.length - 1));
  const bx = pos[Math.max(0, ticks.indexOf(spec.p))];
  const H = big ? 120 : 50;
  const lineY = big ? 46 : 20;
  const r = big ? 9 : 5;
  return (
    <div className="flex items-center gap-2">
      {spec.label && <span className={`font-game ${big ? 'text-4xl' : 'text-xl'} text-slate-800`}>{spec.label}</span>}
      <div className="relative w-full" style={{ height: H }}>
        <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {/* 수직선과 양쪽 화살표 */}
          <line x1="2" x2="98" y1={lineY} y2={lineY} stroke="#334155" strokeWidth={big ? 0.5 : 0.7} vectorEffect="non-scaling-stroke" />
          {/* 해의 범위: 굵은 선 */}
          <line
            x1={bx}
            x2={spec.dir === 'left' ? 3 : 97}
            y1={lineY - (big ? 12 : 7)}
            y2={lineY - (big ? 12 : 7)}
            stroke={RAY}
            strokeWidth={big ? 6 : 4}
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
          />
          <line x1={bx} x2={bx} y1={lineY - (big ? 12 : 7)} y2={lineY} stroke={RAY} strokeWidth={big ? 4 : 3} vectorEffect="non-scaling-stroke" />
          {pos.map((x, i) => (
            <line key={i} x1={x} x2={x} y1={lineY - (big ? 6 : 4)} y2={lineY + (big ? 6 : 4)} stroke="#334155" strokeWidth={big ? 2 : 1.5} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {/* 화살표 머리와 점은 비율이 찌그러지지 않게 HTML 로 */}
        <span className="absolute left-0 -translate-y-1/2 text-slate-700" style={{ top: lineY, fontSize: big ? 22 : 13 }}>◀</span>
        <span className="absolute right-0 -translate-y-1/2 text-slate-700" style={{ top: lineY, fontSize: big ? 22 : 13 }}>▶</span>
        <span
          className="absolute -translate-y-1/2 font-bold"
          style={{ top: lineY - (big ? 12 : 7), left: spec.dir === 'left' ? 0 : undefined, right: spec.dir === 'right' ? 0 : undefined, color: RAY, fontSize: big ? 26 : 15 }}
        >
          {spec.dir === 'left' ? '◀' : '▶'}
        </span>
        <span
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
          style={{ left: `${bx}%`, top: lineY, width: r * 2, height: r * 2, borderColor: RAY, background: spec.closed ? RAY : '#fff' }}
        />
        {pos.map((x, i) => (
          <span key={i} className={`absolute -translate-x-1/2 text-slate-800 ${big ? 'text-3xl' : 'text-sm'}`} style={{ left: `${x}%`, top: lineY + (big ? 12 : 7) }}>
            <MathText text={ticks[i]} />
          </span>
        ))}
      </div>
    </div>
  );
}

function FigureView({ fig, big }: { fig: Figure; big: boolean }) {
  if (fig.type === 'img') {
    return (
      <img
        src={`${import.meta.env.BASE_URL}${fig.src}`}
        alt="문제 그림"
        draggable={false}
        className={`mx-auto block object-contain ${big ? 'h-[70vh] max-h-[680px] w-full' : 'h-36 max-w-full'}`}
      />
    );
  }
  if (fig.type === 'svg') {
    // 문제은행 스크립트가 만든 고정 SVG (사용자 입력 아님)
    return (
      <div
        className={`mx-auto [&>svg]:h-full [&>svg]:w-full ${big ? 'h-[70vh] max-h-[640px] w-full' : 'h-36 w-48'}`}
        dangerouslySetInnerHTML={{ __html: fig.svg }}
      />
    );
  }
  return (
    // 작은 그림에서 보기 여러 개(①~④)는 2열로 놓아 문제 칸이 너무 길어지지 않게 한다
    <div className={big ? 'flex flex-col gap-6' : fig.lines.length > 1 ? 'grid grid-cols-2 gap-x-3' : 'flex flex-col'}>
      {fig.lines.map((l, i) => (
        <NumberLine key={i} spec={l} big={big} />
      ))}
    </div>
  );
}

export const FIGURE_HINT = '그림을 누르면 큰 화면이 나옵니다.';

/** 문제 칸 속 작은 그림. 누르면 가운데 팝업, 팝업을 다시 누르면 닫힘 */
export function FigureBox({ fig }: { fig: Figure }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [fig]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 block w-full max-w-lg overflow-hidden rounded-2xl border-2 border-slate-200 bg-white px-3 py-2 text-left hover:border-sky-400"
        aria-label="그림 크게 보기"
      >
        <FigureView fig={fig} big={false} />
      </button>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/70 p-4" onClick={() => setOpen(false)} role="dialog" aria-label="그림 크게 보기 (누르면 닫혀요)">
          <div className="anim-pop max-h-full w-full max-w-4xl overflow-auto rounded-3xl border-4 border-slate-800 bg-white px-8 py-6 text-slate-900 shadow-[0_8px_0_#1d2430]">
            <FigureView fig={fig} big />
            <div className="mt-4 text-center text-sm text-slate-500">아무 곳이나 누르면 닫혀요</div>
          </div>
        </div>
      )}
    </>
  );
}
