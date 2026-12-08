// 수 몬스터 문제은행: 동아출판 중학 수학2 연산학습지 1단원 (1.1 유리수의 소수 표현, 1.2 유한소수와 순환소수)
// 학습지 앞쪽 → 뒤쪽으로 갈수록 어려워지므로 쪽 순서대로 일반(1) · 희귀(2) · 전설(3) 난이도에 나눠 넣는다.
// 정답과 오답 보기는 아래 원자료에서 계산해 만든다(손으로 적은 정답이 없어 틀릴 일이 없다).

import type { Problem } from './problems';

const DOT = '̇';
const TIME: Record<1 | 2 | 3, number> = { 1: 60, 2: 60, 3: 60 };

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** 기약분수 [n/d] (분모 1이면 정수) */
function frac(n: number, d: number): string {
  const g = gcd(n, d) || 1;
  n /= g;
  d /= g;
  return d === 1 ? `${n}` : `[${n}/${d}]`;
}

/** 순환소수 = (정수부, 순환하지 않는 부분, 순환마디) */
interface Rep {
  int: string;
  non: string;
  rep: string;
}

/** 순환마디 양 끝 숫자 위에 점 */
function dotted({ int, non, rep }: Rep): string {
  const mark = rep.length === 1 ? rep + DOT : rep[0] + DOT + rep.slice(1, -1) + rep.at(-1) + DOT;
  return `${int}.${non}${mark}`;
}

/** 순환소수 → [분자, 분모] (약분 전) */
function repToFrac({ int, non, rep }: Rep): [number, number] {
  const whole = Number(int + non + rep);
  const minus = Number(int + non);
  return [whole - minus, Number('9'.repeat(rep.length) + '0'.repeat(non.length))];
}

/** 숫자로 끝나는 말 뒤 조사: 받침이 있으면 a, 없으면 b (0영 1일 3삼 6육 7칠 8팔) */
const has받침 = (num: string) => '013678'.includes(num.at(-1) ?? '');
const j = (num: string, a: string, b: string) => num + (has받침(num) ? a : b);

const sameValue = (a: Rep, b: Rep) => {
  const [an, ad] = repToFrac(a);
  const [bn, bd] = repToFrac(b);
  return an * bd === bn * ad;
};

/** 펼쳐 쓴 소수(0.2888…)에서 정수부·소수 부분 숫자 */
function splitShown(shown: string): { int: string; digits: string } {
  const [int, rest] = shown.replace('…', '').split('.');
  return { int, digits: rest };
}

/** 분수 n/d 를 순환소수로 (긴 나눗셈) */
function fracToRep(n: number, d: number): Rep {
  const int = Math.floor(n / d);
  let r = n % d;
  const seen = new Map<number, number>();
  let digits = '';
  while (!seen.has(r)) {
    seen.set(r, digits.length);
    r *= 10;
    digits += Math.floor(r / d);
    r %= d;
  }
  const start = seen.get(r)!;
  return { int: `${int}`, non: digits.slice(0, start), rep: digits.slice(start) };
}

/** 정답과 자릿수만 다른 '점 위치를 잘못 찍은' 오답 후보 */
function misplacedDots(correct: Rep): string[] {
  const digits = correct.non + correct.rep.repeat(4);
  const out: { s: string; dist: number }[] = [];
  for (let p = 0; p <= correct.non.length + 2; p++) {
    for (let l = 1; l <= Math.max(3, correct.rep.length + 1); l++) {
      if (p + l > digits.length) continue;
      const cand: Rep = { int: correct.int, non: digits.slice(0, p), rep: digits.slice(p, p + l) };
      if (sameValue(cand, correct)) continue;
      out.push({ s: dotted(cand), dist: Math.abs(p - correct.non.length) + Math.abs(l - correct.rep.length) });
    }
  }
  const sorted = [...new Map(out.map((o) => [o.s, o])).values()].sort((a, b) => a.dist - b.dist);
  // 후보가 모자라면(0.555… 처럼 한 자리만 순환) 값이 다른 흔한 실수를 덧붙인다
  const extra = [
    `${correct.int}.${correct.non}${correct.rep}`, // 점을 빠뜨린 유한소수
    dotted({ ...correct, non: '0' + correct.non }), // 자리를 한 칸 밀림
    dotted({ ...correct, int: `${Number(correct.int) + 1}` }),
  ];
  return [...shuffle(sorted.slice(0, 6)).map((o) => o.s), ...extra];
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function make(level: 1 | 2 | 3, question: string, correct: string, wrongs: string[], explain: string): Problem {
  const set = new Set<string>([correct]);
  for (const w of wrongs) if (set.size < 4 && w !== correct) set.add(w);
  const choices = shuffle([...set]);
  return { attr: '수', level, question, choices, answer: choices.indexOf(correct), explain, timeLimit: TIME[level] };
}

const decStr = (num: number, places: number): string => {
  if (places <= 0) return `${num * 10 ** -places}`;
  const s = `${num}`.padStart(places + 1, '0');
  return `${s.slice(0, -places)}.${s.slice(-places)}`.replace(/0+$/, '').replace(/\.$/, '');
};

// ---------------- 원자료 (학습지 그대로) ----------------

/** [31~40] 순환마디 구하기: [펼친 소수, 순환하지 않는 자릿수, 순환마디] */
const P_CYCLE: [string, number, string][] = [
  ['0.666…', 0, '6'],
  ['1.2111…', 1, '1'],
  ['0.151515…', 0, '15'],
  ['0.03777…', 2, '7'],
  ['4.484848…', 0, '48'],
  ['2.5070707…', 1, '07'],
  ['6.823823823…', 0, '823'],
  ['11.19121212…', 2, '12'],
  ['2.020020020…', 0, '020'],
  ['1.3101101101…', 1, '101'],
];

/** [41~50] 점을 찍어 간단히 */
const P_DOT: [string, number, string][] = [
  ['0.555…', 0, '5'],
  ['0.2888…', 1, '8'],
  ['5.141414…', 0, '14'],
  ['0.0767676…', 1, '76'],
  ['3.19666…', 2, '6'],
  ['0.385385385…', 0, '385'],
  ['2.21929292…', 2, '92'],
  ['7.167167167…', 0, '167'],
  ['1.1025025025…', 1, '025'],
  ['9.01910910910…', 2, '910'],
];

/** [51~60] 분수 → 순환소수 */
const P_TOREP: [number, number][] = [
  [1, 3], [7, 9], [11, 6], [11, 12], [8, 11], [13, 18], [7, 22], [20, 27], [10, 33], [25, 37],
];

/** [71~80] 10의 거듭제곱으로 유한소수 */
const P_FINITE: [number, number][] = [
  [5, 2], [7, 4], [6, 5], [11, 25], [9, 8], [7, 20], [3, 16], [13, 40], [21, 80], [8, 125],
];

/** [33~40], [61~70], [91~100] 순환소수 → 분수: [정수부, 순환하지 않는 부분, 순환마디] */
const P_TOFRAC: [string, string, string][] = [
  ['0', '0', '8'], ['0', '00', '3'], ['0', '0', '54'], ['0', '8', '7'], ['0', '3', '24'], ['2', '0', '8'], ['5', '8', '12'], ['1', '04', '5'],
  ['0', '', '4'], ['0', '', '81'], ['0', '', '07'], ['0', '', '295'], ['0', '', '834'], ['7', '', '5'], ['5', '', '3'], ['1', '', '38'], ['12', '', '46'], ['2', '', '675'],
  ['0', '0', '3'], ['0', '0', '71'], ['0', '00', '4'], ['0', '4', '5'], ['0', '03', '6'], ['0', '1', '73'], ['6', '3', '8'], ['3', '1', '45'], ['2', '2', '96'], ['1', '00', '2'],
];

// ---------------- 문제 만들기 ----------------

function cycleProblem([shown, nonLen, rep]: [string, number, string]): Problem {
  const { digits } = splitShown(shown);
  const cands = new Set<string>();
  for (let i = 0; i <= Math.min(3, digits.length - 1); i++)
    for (let l = 1; l <= 4; l++) if (i + l <= digits.length) cands.add(digits.slice(i, i + l));
  cands.delete(rep);
  const near = [...cands].sort((a, b) => Math.abs(a.length - rep.length) - Math.abs(b.length - rep.length)).slice(0, 6);
  const extra = [`0${rep}`, `${rep}0`, `${splitShown(shown).int}${rep}`];
  return make(1, `다음 순환소수의 순환마디는?\n${shown}`, rep, [...shuffle(near), ...extra], `소수점 아래 ${nonLen ? `${digits.slice(0, nonLen)} 다음부터 ` : ''}${j(rep, '이', '가')} 끝없이 되풀이돼요. 순환마디는 ${j(rep, '이에요', '예요')}.`);
}

function dotProblem([shown, nonLen, rep]: [string, number, string]): Problem {
  const { int, digits } = splitShown(shown);
  const r: Rep = { int, non: digits.slice(0, nonLen), rep };
  const ans = dotted(r);
  return make(1, `다음 순환소수를 순환마디에 점을 찍어 간단히 나타내면?\n${shown}`, ans, misplacedDots(r), `순환마디 ${rep}의 ${rep.length === 1 ? '숫자' : '처음과 끝 숫자'} 위에 점을 찍어요. ${ans}`);
}

function toRepProblem([n, d]: [number, number]): Problem {
  const r = fracToRep(n, d);
  const ans = dotted(r);
  const long = `${r.int}.${r.non}${r.rep.repeat(Math.ceil(6 / r.rep.length))}…`;
  return make(2, `다음 분수를 순환소수로 나타내면?\n[${n}/${d}]`, ans, misplacedDots(r), `${n} ÷ ${d} = ${long} 이므로 ${ans}`);
}

function finiteProblem([n, d]: [number, number]): Problem {
  let k = 0;
  while (10 ** k % d !== 0) k++;
  const m = 10 ** k / d;
  const ans = decStr(n * m, k);
  // 흔한 실수: 소수점 위치 잘못, 분모를 하나 더 곱함
  let k2 = 0;
  while (10 ** k2 % (2 * d) !== 0) k2++;
  const wrongs = [decStr(n * m, k + 1), decStr(n * m, k - 1), decStr(n * (10 ** k2 / (2 * d)), k2), decStr(n * m + 1, k)];
  return make(2, `다음 분수를 10의 거듭제곱을 이용하여 유한소수로 나타내면?\n[${n}/${d}]`, ans, wrongs, `분모와 분자에 ${j(`${m}`, '을', '를')} 곱하면 [${n * m}/${10 ** k}] = ${ans}`);
}

function toFracProblem([int, non, rep]: [string, string, string]): Problem {
  const r: Rep = { int, non, rep };
  const [num, den] = repToFrac(r);
  const ans = frac(num, den);
  const whole = Number(int + non + rep);
  const minus = Number(int + non);
  const allNines = Number('9'.repeat(non.length + rep.length));
  const wrongs = [frac(whole, den), frac(num, allNines), frac(whole - Number(int), den), frac(num, den * 10), frac(num, 10 ** (non.length + rep.length)), frac(num + 1, den)];
  return make(3, `다음 순환소수를 기약분수로 나타내면?\n${dotted(r)}`, ans, wrongs, `(${whole} − ${minus}) ÷ ${den} = [${num}/${den}]${frac(num, den) !== `[${num}/${den}]` ? ` = ${ans}` : ''}`);
}

const LEVEL1 = [...P_CYCLE.map((p) => () => cycleProblem(p)), ...P_DOT.map((p) => () => dotProblem(p))];
const LEVEL2 = [...P_TOREP.map((p) => () => toRepProblem(p)), ...P_FINITE.map((p) => () => finiteProblem(p))];
const LEVEL3 = P_TOFRAC.map((p) => () => toFracProblem(p));
const POOL: Record<1 | 2 | 3, (() => Problem)[]> = { 1: LEVEL1, 2: LEVEL2, 3: LEVEL3 };

/** 최근에 낸 문제는 다시 내지 않는다 (같은 반 수업 한 번 동안) */
const recent: Record<1 | 2 | 3, number[]> = { 1: [], 2: [], 3: [] };

export function numberBankProblem(level: 1 | 2 | 3): Problem {
  const pool = POOL[level];
  const keep = Math.floor(pool.length * 0.6);
  let i = Math.floor(Math.random() * pool.length);
  for (let tries = 0; tries < 30 && recent[level].includes(i); tries++) i = Math.floor(Math.random() * pool.length);
  recent[level] = [...recent[level], i].slice(-keep);
  return pool[i]();
}

/** 확인용: 모든 문제를 한 번씩 만든다 */
export function allNumberBankProblems(): Problem[] {
  return [...LEVEL1, ...LEVEL2, ...LEVEL3].map((f) => f());
}

/** 확인용: 펼쳐 쓴 소수가 원자료의 순환마디와 맞는지 */
export function checkNumberBank(): string[] {
  const errs: string[] = [];
  for (const [shown, nonLen, rep] of [...P_CYCLE, ...P_DOT]) {
    const { digits } = splitShown(shown);
    const expect = digits.slice(0, nonLen) + rep.repeat(8);
    if (!expect.startsWith(digits)) errs.push(`${shown}: ${nonLen}/${rep}`);
  }
  return errs;
}
