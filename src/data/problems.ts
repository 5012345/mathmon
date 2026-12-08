// 속성별 문제 생성기 (중학교 2학년 범위)
// 분수는 [분자/분모] 로 적고 화면에서 위아래 분수로 그린다. 순환소수는 순환마디 양 끝 숫자 위에 점(◌̇)을 찍는다.

import type { Attr } from './monsters';
import { numberBankProblem } from './numberBank';
import { LINEAR_BANK } from './linearBank';
import { INEQ_BANK } from './inequalityBank';
import { FUNC_BANK } from './functionBank';
import { EQ_BANK } from './equationBank';
import { TRI_BANK } from './triangleBank';
import { QUAD_BANK } from './quadBank';
import { PROB_BANK } from './probBank';
import type { BankItem } from './bankTypes';
import type { Figure } from '../ui/Figure';

export interface Problem {
  attr: Attr;
  level: 1 | 2 | 3;
  question: string;
  choices: string[]; // 4개
  answer: number; // 정답 번호 (0~3)
  explain: string; // 오답일 때 보여 줄 풀이 한 줄
  timeLimit: number; // 초
  fig?: Figure; // 문제 그림 (수직선 등). 누르면 크게 보인다
}

// 제한 시간은 전설 몬스터 전투와 PvP에서만 쓴다 (DigitalClock.TIMED_LIMIT 과 같음)
const TIME: Record<1 | 2 | 3, number> = { 1: 60, 2: 60, 3: 60 };

const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** 기약분수 문자열. 분모가 1이면 정수 */
export function frac(n: number, d: number): string {
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d) || 1;
  n /= g;
  d /= g;
  if (d === 1) return `${n}`;
  return n < 0 ? `-[${-n}/${d}]` : `[${n}/${d}]`;
}

const DOT = '̇';
/** 순환소수 표기: intPart.nonRep + 순환마디(양 끝 위에 점) */
export function repDec(intPart: number, nonRep: string, rep: string): string {
  const marked = rep.length === 1 ? rep + DOT : rep[0] + DOT + rep.slice(1, -1) + rep.at(-1) + DOT;
  return `${intPart}.${nonRep}${marked}`;
}

// ---------------- 수: 유리수와 순환소수 ----------------

// 동아출판 연산학습지 1단원 문제은행에서 낸다 (src/data/numberBank.ts)
function numberProblem(level: 1 | 2 | 3): Problem {
  return numberBankProblem(level);
}

// ---------------- 일차식 (식의 계산) ----------------
// 동아출판 연산학습지 2단원 문제은행 (src/data/linearBank.ts, scripts/build_linear_bank.py 로 생성)
// 일반 몬스터(난이도 1) = 학습지 1·3·6쪽, 희귀·전설(2·3) = 나머지 쪽

const recentLinear: Record<'basic' | 'adv', string[]> = { basic: [], adv: [] };

function linearExprProblem(level: 1 | 2 | 3): Problem {
  const tier = level === 1 ? 'basic' : 'adv';
  const pool = LINEAR_BANK.filter((b) => b.tier === tier);
  const keep = Math.floor(pool.length * 0.6);
  let item = pick(pool);
  for (let t = 0; t < 30 && recentLinear[tier].includes(item.id); t++) item = pick(pool);
  recentLinear[tier] = [...recentLinear[tier], item.id].slice(-keep);
  const choices = [item.a, ...item.w].sort(() => Math.random() - 0.5);
  return { attr: '일차식', level, question: item.q, choices, answer: choices.indexOf(item.a), explain: item.e, timeLimit: TIME[level] };
}

// ---------------- 방정식: 연립일차방정식 ----------------
// 동아출판 연산학습지 3단원 '방' 문제은행 (src/data/equationBank.ts, scripts/build_eq_bank.py 로 생성)
// 일반 = 1~2쪽, 희귀 = 3~7쪽, 전설 = 8쪽부터

function equationProblem(level: 1 | 2 | 3): Problem {
  return bankProblem(EQ_BANK, '방정식', level);
}

// ---------------- 부등식 ----------------
// 동아출판 연산학습지 3단원 문제은행 (src/data/inequalityBank.ts, scripts/build_ineq_bank.py 로 생성)
// 일반 몬스터(난이도 1) = '3단원부-초', 희귀·전설(2·3) = '3단원부' 2~9쪽. 수직선 그림이 있는 문제는 fig 를 함께 낸다

const recentIneq: Record<'basic' | 'adv', string[]> = { basic: [], adv: [] };

function inequalityProblem(level: 1 | 2 | 3): Problem {
  const tier = level === 1 ? 'basic' : 'adv';
  const pool = INEQ_BANK.filter((b) => b.tier === tier);
  const keep = Math.floor(pool.length * 0.6);
  let item = pick(pool);
  for (let t = 0; t < 30 && recentIneq[tier].includes(item.id); t++) item = pick(pool);
  recentIneq[tier] = [...recentIneq[tier], item.id].slice(-keep);
  if (import.meta.env.MODE === 'check') {
    // 확인용 빌드에서만: ?pid=문제id 로 특정 문제를 낸다
    const forced = INEQ_BANK.find((b) => b.id === new URLSearchParams(window.location.search).get('pid'));
    if (forced) item = forced;
  }
  // 보기가 그림 번호(①~④)인 문제는 순서를 섞지 않는다
  const choices = item.fixed ? [item.a, ...item.w].sort() : [item.a, ...item.w].sort(() => Math.random() - 0.5);
  return { attr: '부등식', level, question: item.q, choices, answer: choices.indexOf(item.a), explain: item.e, timeLimit: TIME[level], fig: item.fig };
}

// ---------------- 함수: 일차함수와 그래프 ----------------
// 동아출판 연산학습지 4단원 문제은행 (src/data/functionBank.ts, scripts/build_func_bank.py 로 생성)
// 일반 몬스터(난이도 1) = 1~2쪽, 희귀·전설(2·3) = 3~9쪽. 좌표평면·직사각형 그림은 fig

const recentBank: Record<string, string[]> = {};

/** 문제은행에서 한 문항: 등급에 맞는 칸에서, 최근에 낸 문제는 피한다 */
function bankProblem(bank: BankItem[], attr: Attr, level: 1 | 2 | 3): Problem {
  // 난이도 1 = 일반, 2 = 희귀, 3 = 전설. 희귀·전설을 나눠 둔 문제은행(rare/legend)이면 그 칸을, 아니면 adv 를 쓴다
  const want = level === 1 ? 'basic' : level === 2 ? 'rare' : 'legend';
  const tier = level === 1 || bank.some((b) => b.tier === want) ? want : 'adv';
  const pool = bank.filter((b) => b.tier === tier);
  const key = `${attr}-${tier}`;
  const recent = (recentBank[key] ??= []);
  let item = pick(pool);
  for (let t = 0; t < 30 && recent.includes(item.id); t++) item = pick(pool);
  recentBank[key] = [...recent, item.id].slice(-Math.floor(pool.length * 0.6));
  if (import.meta.env.MODE === 'check') {
    // 확인용 빌드에서만: ?pid=문제id 로 특정 문제를 낸다
    const forced = bank.find((b) => b.id === new URLSearchParams(window.location.search).get('pid'));
    if (forced) item = forced;
  }
  const choices = item.fixed ? [item.a, ...item.w].sort() : [item.a, ...item.w].sort(() => Math.random() - 0.5);
  return { attr, level, question: item.q, choices, answer: choices.indexOf(item.a), explain: item.e, timeLimit: TIME[level], fig: item.fig };
}

function functionProblem(level: 1 | 2 | 3): Problem {
  return bankProblem(FUNC_BANK, '함수', level);
}

// ---------------- 삼각형의 성질 ----------------
// 동아출판 연산학습지 5단원_2 문제은행 (src/data/triangleBank.ts, scripts/build_tri_bank.py 로 생성)
// 일반 몬스터(난이도 1) = 1, 2, 7, 8, 9쪽, 희귀·전설(2·3) = 나머지 쪽. 도형 그림은 public/figs/tri/*.webp

// ---------------- 사각형의 성질 ----------------
// 동아출판 연산학습지 6단원 문제은행 (src/data/quadBank.ts, scripts/build_quad_bank.py 로 생성)
// 문제 난이도로 나눔: basic = 일반, rare = 희귀, legend = 전설. 도형 그림은 public/figs/quad/*.webp

// ---------------- 확률 ----------------
// 동아출판 연산학습지 8단원 문제은행 (src/data/probBank.ts, scripts/build_prob_bank.py 로 생성)
// 문제 난이도로 나눔: basic = 일반, rare = 희귀, legend = 전설. 그림·표는 public/figs/prob/*.webp

const GEN: Record<Attr, (level: 1 | 2 | 3) => Problem> = {
  수: numberProblem,
  일차식: linearExprProblem,
  방정식: equationProblem,
  부등식: inequalityProblem,
  함수: functionProblem,
  삼각형: (l) => bankProblem(TRI_BANK, '삼각형', l),
  사각형: (l) => bankProblem(QUAD_BANK, '사각형', l),
  확률: (l) => bankProblem(PROB_BANK, '확률', l),
};

export function makeProblem(attr: Attr, level: 1 | 2 | 3): Problem {
  return GEN[attr](level);
}
