// 감정 표현: 키보드 1~9·0 또는 화면 아래 '감정' 버튼 → 내 캐릭터 위 말풍선 (같은 반 친구 화면에도 보인다)
import { useSyncExternalStore } from 'react';

export const EMOTES = ['😀', '😂', '😍', '👍', '👏', '😮', '🤔', '😢', '😤', '👋'] as const;
export const EMOTE_LABELS = ['웃음', '빵 터짐', '좋아요', '최고', '박수', '놀람', '생각 중', '슬픔', '분함', '안녕'];
/** 키 '1'~'9' → 0~8, '0' → 9 */
export const EMOTE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
export const EMOTE_SHOW_MS = 3000; // 말풍선이 떠 있는 시간
export const EMOTE_COOLDOWN = 1000; // 연달아 누를 때 최소 간격 (서버 쓰기 줄이기)

export interface MyEmote {
  i: number;
  at: number;
}
let mine: MyEmote | null = null;
let lastSent = 0;
const listeners = new Set<() => void>();
let sender: ((i: number, at: number) => void) | null = null;

/** session.ts 가 수업 방에 들어온 뒤 연결 (친구에게 보내기) */
export function setEmoteSender(fn: (i: number, at: number) => void) {
  sender = fn;
}

export function sendEmote(i: number) {
  const now = Date.now();
  if (i < 0 || i >= EMOTES.length || now - lastSent < EMOTE_COOLDOWN) return;
  lastSent = now;
  mine = { i, at: now };
  listeners.forEach((l) => l());
  sender?.(i, now);
}

export function useMyEmote(): MyEmote | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => mine,
  );
}
