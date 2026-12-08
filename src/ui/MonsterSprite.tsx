import { useState } from 'react';
import { ATTR_COLOR, type Attr, type Grade, type Monster } from '../data/monsters';

/**
 * AI로 만든 그림(캔바)을 public/monsters/<id>.webp 로 넣고 여기 id를 적으면 그 그림을 쓴다.
 * 배경을 투명하게 지우고 384×384로 줄여서 넣는다.
 * 목록에 없으면 속성별 임시 그림(SVG)을 그린다.
 */
export const ART_READY: string[] = [
  'dodori', // 도돌이
  'cyclesnake', // 순환뱀
  'cycleseahorse', // 순환해마
  'bracketcrab', // 괄호게
  'gatherbee', // 모음벌
  'expandgolem', // 전개골렘
  'mijimong', // 미지몽
  'eraseraccoon', // 소거너구리
  'twineagle', // 쌍식수리
  'slopree', // 기울달팽이
  'interceptmole', // 절편두더지
  'gridwyvern', // 좌표비룡
  'rangewhale', // 범위고래
  'isorabbit', // 이등토끼
  'tridol', // 삼각돌이
  'centerowl', // 외내심부엉이
  'rhombutterfly', // 마름모나비
  'paraturtle', // 평행거북
  'squarefort', // 네모성채
  'flipsquirrel', // 홀짝람쥐
  'lotoctopus', // 제비문어
  'dicecat', // 주사위냥
  'angsparrow', // 꺽쇠참새
  'anggator', // 꺽쇠악어
  'ringtree', // 나이테거목
  'likelotus', // 동류연꽃
  'ineqscorpion', // 부등전갈
  'flytrap', // 부등호파리지옥
  'magicfox', // 마술여우
];

const OUT = '#1d2430';

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + 255 * amt)));
  const r = c(n >> 16), g = c((n >> 8) & 255), b = c(n & 255);
  return `rgb(${r},${g},${b})`;
}

function Eyes({ x1, x2, y, r = 5 }: { x1: number; x2: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x1} cy={y} r={r} fill="#fff" stroke={OUT} strokeWidth="2" />
      <circle cx={x2} cy={y} r={r} fill="#fff" stroke={OUT} strokeWidth="2" />
      <circle cx={x1 + 1} cy={y + 1} r={r * 0.5} fill={OUT} />
      <circle cx={x2 + 1} cy={y + 1} r={r * 0.5} fill={OUT} />
    </g>
  );
}

function Body({ attr, main, light, dark }: { attr: Attr; main: string; light: string; dark: string }) {
  const s = { stroke: OUT, strokeWidth: 3, strokeLinejoin: 'round' as const };
  switch (attr) {
    case '수':
      return (
        <g>
          <path d="M18 98 Q16 82 34 82 L92 82 Q104 82 102 96 Q100 102 90 102 L28 102 Q18 102 18 98Z" fill={light} {...s} />
          <circle cx="66" cy="62" r="30" fill={main} {...s} />
          <path d="M66 62 m0 -4 a4 4 0 1 1 -4 4 a9 9 0 1 1 9 9 a15 15 0 1 1 -15 -15 a21 21 0 1 1 21 21" fill="none" stroke={dark} strokeWidth="3" />
          <path d="M30 84 L24 64 M36 84 L38 64" stroke={OUT} strokeWidth="3" />
          <Eyes x1={24} x2={38} y={62} r={6} />
          <text x="86" y="42" fontSize="14" fontWeight="700" fill={OUT}>3</text>
          <circle cx="90" cy="28" r="1.8" fill={OUT} />
        </g>
      );
    case '일차식':
      return (
        <g>
          <ellipse cx="60" cy="74" rx="32" ry="22" fill={main} {...s} />
          <path d="M22 40 Q8 56 22 72" fill="none" stroke={OUT} strokeWidth="10" strokeLinecap="round" />
          <path d="M22 40 Q8 56 22 72" fill="none" stroke={light} strokeWidth="5" strokeLinecap="round" />
          <path d="M98 40 Q112 56 98 72" fill="none" stroke={OUT} strokeWidth="10" strokeLinecap="round" />
          <path d="M98 40 Q112 56 98 72" fill="none" stroke={light} strokeWidth="5" strokeLinecap="round" />
          <path d="M34 94 l-8 10 M48 96 l-4 10 M72 96 l4 10 M86 94 l8 10" stroke={OUT} strokeWidth="3" strokeLinecap="round" />
          <Eyes x1={50} x2={70} y={60} />
          <path d="M54 80 Q60 85 66 80" fill="none" stroke={OUT} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case '방정식':
      return (
        <g>
          <path d="M28 100 V56 a32 32 0 0 1 64 0 V100 l-10 -9 -11 9 -11 -9 -11 9 -11 -9z" fill={main} {...s} />
          <path d="M53 34 L67 46 M67 34 L53 46" stroke={dark} strokeWidth="5" strokeLinecap="round" />
          <Eyes x1={48} x2={72} y={62} r={6} />
          <ellipse cx="60" cy="80" rx="5" ry="4" fill={OUT} />
        </g>
      );
    case '부등식':
      return (
        <g>
          <ellipse cx="54" cy="68" rx="30" ry="28" fill={main} {...s} />
          <path d="M84 56 L108 66 L84 76" fill="#ffc83d" {...s} />
          <path d="M30 70 Q14 60 18 44 Q30 52 38 62" fill={dark} {...s} />
          <path d="M46 96 v8 M62 96 v8" stroke={OUT} strokeWidth="3" strokeLinecap="round" />
          <circle cx="68" cy="58" r="6" fill="#fff" stroke={OUT} strokeWidth="2" />
          <circle cx="69" cy="59" r="3" fill={OUT} />
          <path d="M36 80 h28" stroke={light} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case '함수':
      return (
        <g>
          <path d="M14 100 Q12 84 28 84 L100 84 Q108 84 108 96 L108 100Z" fill={light} {...s} />
          <polygon points="44,84 100,84 100,34" fill={main} {...s} />
          <path d="M86 84 V72 H100" fill="none" stroke={OUT} strokeWidth="2" />
          <path d="M26 84 L20 62 M34 84 L36 62" stroke={OUT} strokeWidth="3" />
          <Eyes x1={20} x2={36} y={60} r={6} />
        </g>
      );
    case '삼각형':
      return (
        <g>
          <polygon points="60,16 104,100 16,100" fill={main} {...s} />
          <polygon points="60,32 70,52 50,52" fill={light} />
          <path d="M28 100 a10 10 0 0 0 -5 -9 M92 100 a10 10 0 0 1 5 -9" fill="none" stroke="#fff" strokeWidth="2.5" />
          <rect x="44" y="64" width="10" height="10" rx="2" fill={OUT} />
          <rect x="66" y="64" width="10" height="10" rx="2" fill={OUT} />
          <path d="M50 84 H70" stroke={OUT} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );
    case '사각형':
      return (
        <g>
          <ellipse cx="60" cy="92" rx="40" ry="10" fill={light} {...s} />
          <path d="M26 88 L40 46 L94 46 L80 88Z" fill={main} {...s} />
          <path d="M33 67 L87 67 M53 46 L46 88 M73 46 L66 88" stroke={dark} strokeWidth="3" />
          <circle cx="102" cy="78" r="12" fill={light} {...s} />
          <circle cx="106" cy="75" r="2.5" fill={OUT} />
        </g>
      );
    case '확률':
      return (
        <g>
          <polygon points="32,40 38,18 52,38" fill={main} {...s} />
          <polygon points="88,40 82,18 68,38" fill={main} {...s} />
          <rect x="26" y="34" width="68" height="66" rx="14" fill={main} {...s} />
          <rect x="34" y="40" width="24" height="10" rx="5" fill="#fff" opacity=".35" />
          <ellipse cx="47" cy="58" rx="6" ry="7" fill="#ffd23f" stroke={OUT} strokeWidth="2" />
          <ellipse cx="73" cy="58" rx="6" ry="7" fill="#ffd23f" stroke={OUT} strokeWidth="2" />
          <rect x="45.5" y="53" width="3" height="10" rx="1.5" fill={OUT} />
          <rect x="71.5" y="53" width="3" height="10" rx="1.5" fill={OUT} />
          <circle cx="40" cy="86" r="4" fill="#fff" />
          <circle cx="60" cy="86" r="4" fill="#fff" />
          <circle cx="80" cy="86" r="4" fill="#fff" />
          <path d="M94 84 Q112 82 106 60" fill="none" stroke={OUT} strokeWidth="6" strokeLinecap="round" />
        </g>
      );
  }
}

function GradeMark({ grade }: { grade: Grade }) {
  if (grade === '일반') return null;
  if (grade === '희귀')
    return (
      <g fill="#cfd8e3" stroke={OUT} strokeWidth="1.5">
        <path d="M104 18 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" />
        <path d="M14 28 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
      </g>
    );
  return (
    <g>
      <circle cx="60" cy="62" r="56" fill="none" stroke="#ffcf33" strokeWidth="5" strokeDasharray="10 7" opacity=".9" />
      <path d="M48 8 l6 10 6 -10 6 10 6 -10 -2 14 h-20z" fill="#ffcf33" stroke={OUT} strokeWidth="2" strokeLinejoin="round" />
    </g>
  );
}

export default function MonsterSprite({
  monster,
  size = 160,
  flip = false,
  className = '',
}: {
  monster: Monster;
  size?: number;
  flip?: boolean;
  className?: string;
}) {
  const [imgOk, setImgOk] = useState(true);
  const style = { width: size, height: size, transform: flip ? 'scaleX(-1)' : undefined };
  if (ART_READY.includes(monster.id) && imgOk) {
    return (
      <img
        src={`${import.meta.env.BASE_URL}monsters/${monster.id}.webp`}
        alt={monster.name}
        style={{ ...style, objectFit: 'contain' }}
        className={className}
        onError={() => setImgOk(false)}
        draggable={false}
      />
    );
  }
  const base = ATTR_COLOR[monster.attr];
  const tone = monster.grade === '전설' ? -0.08 : monster.grade === '희귀' ? -0.03 : 0.05;
  const main = shade(base, tone);
  return (
    <svg viewBox="0 0 120 120" style={style} className={className} role="img" aria-label={monster.name}>
      <GradeMark grade={monster.grade} />
      <Body attr={monster.attr} main={main} light={shade(base, 0.32)} dark={shade(base, -0.25)} />
    </svg>
  );
}
