// 학습지 문제은행 한 문항 (scripts/build_*_bank.py 가 만든다)
import type { Figure } from '../ui/Figure';

export interface BankItem {
  id: string;
  tier: 'basic' | 'adv' | 'rare' | 'legend'; // basic = 일반, adv = 희귀·전설 함께, rare = 희귀만, legend = 전설만
  q: string; // 질문\n식
  a: string; // 정답
  w: string[]; // 오답 3개
  e: string; // 풀이
  fig?: Figure; // 그림 (누르면 크게)
  fixed?: boolean; // 보기 순서 고정 (①~④, ㄱ~ㄹ)
}
