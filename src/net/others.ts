// 다른 참가자 위치 (같은 수업 방). 3D 화면과 전체 지도가 함께 읽는다.
import { useSyncExternalStore } from 'react';

export interface Other {
  uid: string;
  name: string;
  x: number; // 받은 위치
  z: number;
  dx: number; // 화면에 그리는 위치 (부드럽게 따라감)
  dz: number;
  seenAt: number;
  busy?: 'battle' | 'pvp'; // 전투·대전 중이면 도감 공유를 받을 수 없다
}

export const others = new Map<string, Other>();
let version = 0;
const listeners = new Set<() => void>();

function bump() {
  version++;
  listeners.forEach((l) => l());
}

export function setOthers(all: Record<string, { x: number; z: number; n: string; t: number; b?: 'battle' | 'pvp' }>, myUid: string) {
  const now = Date.now();
  let changed = false;
  for (const [uid, p] of Object.entries(all)) {
    if (uid === myUid || typeof p?.x !== 'number') continue;
    const cur = others.get(uid);
    if (cur) {
      cur.x = p.x;
      cur.z = p.z;
      cur.name = p.n;
      cur.seenAt = now;
      cur.busy = p.b;
    } else {
      others.set(uid, { uid, name: p.n, x: p.x, z: p.z, dx: p.x, dz: p.z, seenAt: now, busy: p.b });
      changed = true;
    }
  }
  for (const uid of [...others.keys()]) {
    if (!all[uid]) {
      others.delete(uid);
      changed = true;
    }
  }
  if (changed) bump();
}

export function clearOthers() {
  if (others.size) {
    others.clear();
    bump();
  }
}

/** 참가자 목록이 바뀔 때만 다시 그리게 한다 (위치는 매 프레임 직접 읽음) */
export function useOthersVersion(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
  );
}
