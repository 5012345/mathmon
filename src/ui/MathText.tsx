// 문제 글자 그리기
//  [분자/분모] → 위아래 분수 (분자·분모에 문자, 지수가 들어가도 됨)
//  ^{n}        → 위 첨자 지수
//  숫자 + ◌̇   → 순환마디 점
//  - (식 앞)   → 수학 기호 −,  줄바꿈 지원

import type { ReactNode } from 'react';

function Frac({ n, d }: { n: ReactNode; d: ReactNode }) {
  return (
    <span className="mx-0.5 inline-flex flex-col items-center align-middle text-[0.85em] leading-none">
      <span className="px-0.5 pb-0.5">{n}</span>
      <span className="w-full border-t-2 border-current" />
      <span className="px-0.5 pt-0.5">{d}</span>
    </span>
  );
}

/** 순환마디 점: 글꼴과 관계없이 숫자 바로 위에 점을 그린다 */
function Dotted({ d }: { d: string }) {
  return (
    <span className="relative inline-block">
      {d}
      <span className="absolute left-1/2 top-[-0.08em] h-[0.18em] w-[0.18em] -translate-x-1/2 rounded-full bg-current" />
    </span>
  );
}

/** 위 첨자와 순환소수 점만 있는 조각 */
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\^\{[^}]*\}|\ḋ)/g);
  return (
    <>
      {parts.map((p, i) => {
        const sup = p.match(/^\^\{([^}]*)\}$/);
        if (sup) return <sup key={i} className="ml-px text-[0.62em] font-semibold">{sup[1]}</sup>;
        if (/^\ḋ$/.test(p)) return <Dotted key={i} d={p[0]} />;
        return p ? <span key={i}>{p}</span> : null;
      })}
    </>
  );
}

function Line({ text }: { text: string }) {
  // 하이픈은 모두 수학 기호 − 로 (설명 문장에는 하이픈을 쓰지 않는다)
  const parts = text.replace(/-/g, '−').split(/(\[[^[\]]*\/[^[\]]*\])/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[([^[\]]*)\/([^[\]/]*)\]$/);
        if (m) return <Frac key={i} n={<Inline text={m[1]} />} d={<Inline text={m[2]} />} />;
        return <Inline key={i} text={p} />;
      })}
    </>
  );
}

/** emphasizeRest: 첫 줄은 질문, 나머지 줄은 크게 보여 주는 식 */
export default function MathText({ text, emphasizeRest = false }: { text: string; emphasizeRest?: boolean }) {
  const lines = text.split('\n');
  return (
    <span className="inline-block max-w-full">
      {lines.map((l, i) => (
        <span
          key={i}
          className={`block break-words ${emphasizeRest && i > 0 ? 'mt-1 font-game text-[1.35em] tracking-wide' : ''}`}
        >
          <Line text={l} />
        </span>
      ))}
    </span>
  );
}
