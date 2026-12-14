// 수학 몬스터 아일랜드 — 몬스터 데이터와 전투 공식
// 수치는 모두 초안이다. 시뮬레이션에서 문제가 생기면 이 파일만 고친다.

export type Attr = '수' | '일차식' | '방정식' | '부등식' | '함수' | '삼각형' | '사각형' | '확률';
export type Grade = '일반' | '희귀' | '전설';

export interface Stats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface Monster {
  id: string;
  name: string;
  attr: Attr;
  grade: Grade;
  design: string;
  stats: Stats;
}

export const ATTRS: Attr[] = ['수', '일차식', '방정식', '부등식', '함수', '삼각형', '사각형', '확률'];

/** 속성별 출제 단원 */
export const ATTR_UNIT: Record<Attr, string> = {
  수: '유리수와 순환소수',
  일차식: '일차식과 다항식의 계산',
  방정식: '연립일차방정식',
  부등식: '일차부등식',
  함수: '일차함수와 그래프',
  삼각형: '삼각형의 성질',
  사각형: '사각형의 성질',
  확률: '확률',
};

/** 속성 색 (UI 배지용) */
export const ATTR_COLOR: Record<Attr, string> = {
  수: '#2b7fff',
  일차식: '#f08a24',
  방정식: '#8a4dff',
  부등식: '#d6336c',
  함수: '#e0a800',
  삼각형: '#e5484d',
  사각형: '#0f9d8a',
  확률: '#12a37a',
};

// ---- 등급 ----

export interface GradeInfo {
  statTotal: number; // 능력치 총합
  catchRate: number; // 기본 포획률
  appearRate: number; // 야생 등장 비율
  difficulty: 1 | 2 | 3; // 문제 난이도 단계
  bonus: number; // 등급 추가 데미지
}

export const GRADE: Record<Grade, GradeInfo> = {
  일반: { statTotal: 100, catchRate: 0.6, appearRate: 0.7, difficulty: 1, bonus: 0 },
  희귀: { statTotal: 130, catchRate: 0.4, appearRate: 0.25, difficulty: 2, bonus: 3 },
  전설: { statTotal: 160, catchRate: 0.2, appearRate: 0.05, difficulty: 3, bonus: 6 },
};

// ---- 속성 상성 ----
// 수 < 일차식 < 방정식 = 부등식 < 함수 < 삼각형 < 사각형 < 확률 < 수
// 바로 이웃끼리만 상성이 있고, 방정식과 부등식 사이에는 상성이 없다.

/** 강한 쪽 → 약한 쪽 (9쌍) */
export const STRONG_AGAINST: Record<Attr, Attr[]> = {
  수: ['확률'],
  일차식: ['수'],
  방정식: ['일차식'],
  부등식: ['일차식'],
  함수: ['방정식', '부등식'],
  삼각형: ['함수'],
  사각형: ['삼각형'],
  확률: ['사각형'],
};

export const TYPE_BONUS = 3;

/** 공격하는 쪽이 상대에게 강하면 +3, 아니면 0 */
export function typeBonus(attacker: Attr, defender: Attr): number {
  return STRONG_AGAINST[attacker].includes(defender) ? TYPE_BONUS : 0;
}

/** 상대가 나에게 강한가 (변경 화면의 '불리' 표시) */
export const isWeakAgainst = (me: Attr, enemy: Attr): boolean => STRONG_AGAINST[enemy].includes(me);

// ---- 판정 ----

export type Verdict = 'streak' | 'correct' | 'wrong' | 'switch'; // 연속 정답(PvP) · 정답 · 오답/시간 초과 · 몬스터 교체(공격 없음)

export const VERDICT_RATE: Record<Verdict, number> = {
  streak: 1.2,
  correct: 1.0,
  wrong: 0.5,
  switch: 0,
};

// ---- 레벨 ----
// 레벨이 1 오를 때마다 모든 능력치가 처음 값의 10%씩 늘어난다 (Lv.10 = 1.9배)

export const MAX_LEVEL = 30;
export const levelFactor = (lv = 1): number => 1 + 0.1 * (Math.max(1, Math.min(MAX_LEVEL, lv)) - 1);

/** 레벨을 반영한 능력치 */
export function statsAt(m: Monster, lv = 1): Stats {
  const f = levelFactor(lv);
  return {
    hp: Math.round(m.stats.hp * f),
    atk: Math.round(m.stats.atk * f),
    def: Math.round(m.stats.def * f),
    spd: Math.round(m.stats.spd * f),
  };
}

/** 다음 레벨까지 필요한 경험치 */
export const expToNext = (lv: number): number => 20 + (lv - 1) * 10;

/** 이긴 상대에게서 얻는 경험치 */
export function expForWin(enemy: Monster, enemyLv = 1): number {
  const base = enemy.grade === '전설' ? 30 : enemy.grade === '희귀' ? 18 : 10;
  return base + 2 * (Math.max(1, enemyLv) - 1);
}

/** 전투용 최대 체력: 능력치 체력의 3배 (레벨 반영) */
/**
 * PvP 레벨 보정: 대전에서는 모든 몬스터를 Lv.1 기준으로 계산하고,
 * 팀 평균 레벨이 높은 쪽만 레벨 차 1마다 공격력·체력 +1%, 최대 +2%.
 * (시뮬레이션: 레벨 차가 아무리 커도 높은 쪽 승률 1:1 최대 약 56%, 3:3 최대 약 63% — 목표 66% 이하)
 */
export const PVP_LEVEL_STEP = 0.01;
export const PVP_LEVEL_MAX = 0.02;
/** 대전 계산에 쓰는 레벨 (levelFactor 가 1 + 보너스가 되도록 소수 레벨로 돌려준다) */
export const pvpLevel = (myAvg: number, oppAvg: number): number =>
  1 + Math.min(PVP_LEVEL_MAX, Math.max(0, myAvg - oppAvg) * PVP_LEVEL_STEP) / 0.1;

export const maxHp = (m: Monster, lv = 1): number => Math.round(m.stats.hp * 3 * levelFactor(lv));

// ---- 방어·속도 (12월 9일 시뮬레이션: scripts/sim/balance.ts) ----
/** 방어: 30이 기준. 10 높을 때마다 받는 데미지 10% 감소, 10 낮을 때마다 10% 증가 (방어 55 → 75%, 15 → 115%) */
export const DEF_BASE = 30;
export const defenseFactor = (defender: Monster): number => 1 + (DEF_BASE - defender.stats.def) / 100;
/** 속도: 상대보다 빠르면 속도 차 1마다 공격 데미지 2% 증가, 최대 40%. 느리면 변화 없음 (정답은 언제나 맞는다) */
export const speedFactor = (attacker: Monster, defender: Monster): number =>
  1 + Math.min(0.4, Math.max(0, (attacker.stats.spd - defender.stats.spd) * 0.02));

/** 내 공격 = (기본 공격력 + 상성 추가 + 등급 추가) × 판정 배율 × 상대 방어 × 속도. 공격력은 레벨 반영 */
export function attackDamage(attacker: Monster, defender: Monster, verdict: Verdict, atkLv = 1): number {
  if (verdict === 'switch') return 0;
  const raw = attacker.stats.atk * levelFactor(atkLv) + typeBonus(attacker.attr, defender.attr) + GRADE[attacker.grade].bonus;
  return Math.max(1, Math.round(raw * VERDICT_RATE[verdict] * defenseFactor(defender) * speedFactor(attacker, defender)));
}

/** 상대 몬스터의 반격 = (기본 데미지(공격력의 절반, 레벨 반영) + 상성 추가 + 등급 추가) × 내 방어 × 속도 */
export function counterDamage(enemy: Monster, me: Monster, enemyLv = 1): number {
  const base = Math.round(enemy.stats.atk * levelFactor(enemyLv) * 0.5);
  return Math.max(1, Math.round((base + typeBonus(enemy.attr, me.attr) + GRADE[enemy.grade].bonus) * defenseFactor(me) * speedFactor(enemy, me)));
}

/**
 * 포획 확률 = 기본 포획률 × (2 − 남은 체력 비율) ÷ 2 × 연속 정답 보너스(3연속 ×1.3), 최대 95%
 */
export function catchChance(m: Monster, currentHp: number, streak: number, lv = 1): number {
  // 체력을 0으로 만들면 등급과 상관없이 95%
  if (currentHp <= 0) return 0.95;
  const ratio = Math.max(0, Math.min(1, currentHp / maxHp(m, lv)));
  const bonus = streak >= 3 ? 1.3 : 1;
  return Math.min(0.95, ((GRADE[m.grade].catchRate * (2 - ratio)) / 2) * bonus);
}

// ---- 도감 29종 (속성마다 일반·희귀·전설, 바다 전용 5종 포함) ----

const mk = (
  id: string,
  name: string,
  attr: Attr,
  grade: Grade,
  design: string,
  hp: number,
  atk: number,
  def: number,
  spd: number,
): Monster => ({ id, name, attr, grade, design, stats: { hp, atk, def, spd } });

export const MONSTERS: Monster[] = [
  mk('dodori', '도돌이', '수', '일반', '등껍질 나선을 따라 0.333…의 3이 끝없이 도는 달팽이', 32, 21, 27, 20),
  mk('cyclesnake', '순환뱀', '수', '희귀', '몸 마디마다 142857이 반복되고, 꼬리를 물어 고리를 만드는 뱀', 30, 40, 25, 35),
  mk('cycleseahorse', '순환해마', '수', '전설', '감긴 꼬리가 순환마디를 그리고, 머리 위 두 점이 별처럼 빛나는 해마', 40, 45, 35, 40),
  mk('ringtree', '나이테거목', '수', '전설', '나이테가 소용돌이치는 숲의 고목 정령. 가지마다 0.333…, 1.2323… 같은 순환소수 열매가 열린다', 55, 40, 50, 15),

  mk('likelotus', '동류연꽃', '일차식', '일반', '꽃잎에는 x항만 모이고, 연잎에는 아직 정리되지 않은 여러 항이 섞여 있는 연꽃(동류항 분류)', 32, 21, 27, 20),
  mk('bracketcrab', '괄호게', '일차식', '일반', '집게발이 괄호 모양인 게. 집게를 벌리면 안의 수가 밖으로 퍼진다(분배법칙)', 27, 26, 32, 15),
  mk('gatherbee', '모음벌', '일차식', '희귀', '같은 문자를 단 벌떼. 같은 문자끼리 만나면 한 마리로 합쳐진다(동류항)', 30, 35, 20, 45),
  mk('expandgolem', '전개골렘', '일차식', '전설', '괄호 모양 갑옷을 풀면 팔이 여러 개로 펼쳐지는 돌 거인', 50, 45, 50, 15),

  mk('mijimong', '미지몽', '방정식', '일반', '이마에 x 표시가 있는 유령. 늘 둘이 짝지어 다닌다', 28, 24, 20, 28),
  mk('eraseraccoon', '소거너구리', '방정식', '희귀', '지우개 같은 꼬리로 같은 항을 쓱 지우는 너구리(가감법)', 35, 35, 30, 30),
  mk('twineagle', '쌍식수리', '방정식', '전설', '두 머리가 각각 식 하나를 맡고, 두 시선이 만나는 곳이 해인 독수리', 38, 50, 30, 42),

  mk('angsparrow', '꺽쇠참새', '부등식', '일반', '부리가 > 모양인 참새. 더 큰 쪽으로만 날아간다', 22, 25, 15, 38),
  mk('anggator', '꺽쇠악어', '부등식', '희귀', '입이 > 모양으로 벌어지는 악어. 항상 더 큰 쪽을 향해 입을 벌린다', 39, 38, 35, 18),
  mk('ineqscorpion', '부등전갈', '부등식', '희귀', '두 집게와 꼬리 끝이 부등호로 빛나는 사막 전갈. 더 큰 쪽을 향해 집게를 겨눈다', 30, 45, 35, 20),
  mk('flytrap', '부등호파리지옥', '부등식', '전설', '>, < 모양으로 벌린 입이 셋인 파리지옥. 땅에 그려진 수직선 위에서 해의 범위를 지킨다', 45, 50, 45, 20),
  mk('rangewhale', '범위고래', '부등식', '전설', '등에 수직선이 그려진 고래. 해의 범위만큼 물줄기를 칠하듯 뿜는다', 55, 40, 45, 20),

  mk('slopree', '기울달팽이', '함수', '일반', '직각삼각형 등껍질의 빗변 기울기가 항상 일정한 달팽이', 35, 20, 30, 15),
  mk('interceptmole', '절편두더지', '함수', '희귀', 'x축, y축과 만나는 자리에서만 튀어나오는 두더지', 32, 35, 36, 27),
  mk('gridwyvern', '좌표비룡', '함수', '전설', '날개가 좌표평면 격자이고, 일직선으로만 날아가는 용', 40, 50, 25, 45),

  mk('isorabbit', '이등토끼', '삼각형', '일반', '두 귀 길이가 같아 얼굴이 이등변삼각형인 토끼', 25, 25, 15, 35),
  mk('tridol', '삼각돌이', '삼각형', '희귀', '세 내각의 합이 언제나 180°라 균형을 잃지 않는 바위', 46, 30, 37, 17),
  mk('centerowl', '외내심부엉이', '삼각형', '전설', '삼각형 몸 안팎으로 외접원과 내접원 고리를 두른 부엉이(외심과 내심)', 40, 45, 40, 35),

  mk('rhombutterfly', '마름모나비', '사각형', '일반', '날개 네 장이 모두 마름모인 나비', 23, 25, 20, 32),
  mk('paraturtle', '평행거북', '사각형', '희귀', '등껍질이 평행사변형 타일로 이어진 거북. 마주 보는 변끼리 색이 같다', 38, 32, 42, 18),
  mk('squarefort', '네모성채', '사각형', '전설', '평행·직각·같은 변을 모두 갖춘 정사각형 성벽이 걷는 수호자', 55, 38, 52, 15),

  mk('flipsquirrel', '홀짝람쥐', '확률', '일반', '색이 다른 두 꼬리를 가진 다람쥐. 동전을 모아 홀짝 맞히기 놀이를 즐긴다', 25, 25, 20, 30),
  mk('lotoctopus', '제비문어', '확률', '희귀', '다리마다 제비뽑기 막대를 든 문어. 매번 다른 다리로 공격한다', 35, 35, 26, 34),
  mk('magicfox', '마술여우', '확률', '희귀', '주머니를 멘 늙은 여우 마술사. 3, 7, 8 숫자 카드로 만들 수 있는 경우를 세며 속임수를 꾸민다', 30, 35, 25, 40),
  mk('dicecat', '주사위냥', '확률', '전설', '몸이 주사위인 고양이. 몸의 눈이 매번 다르게 바뀐다', 38, 48, 26, 48),
];

export const STARTER_ID = 'dodori';

export const monsterById = (id: string): Monster | undefined => MONSTERS.find((m) => m.id === id);

/** 능력치 총합이 등급 규칙과 맞는지 검사 (개발 중 확인용) */
export function validateMonsters(): string[] {
  const problems: string[] = [];
  for (const m of MONSTERS) {
    const sum = m.stats.hp + m.stats.atk + m.stats.def + m.stats.spd;
    if (sum !== GRADE[m.grade].statTotal) problems.push(`${m.name}: 능력치 합 ${sum} (기대값 ${GRADE[m.grade].statTotal})`);
  }
  for (const a of ATTRS) {
    for (const g of Object.keys(GRADE) as Grade[]) {
      const n = MONSTERS.filter((m) => m.attr === a && m.grade === g).length;
      if (n < 1) problems.push(`${a} ${g}: ${n}종`);
    }
  }
  return problems;
}
