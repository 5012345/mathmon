// 서버 연결 계층. Firebase 설정이 있으면 Firebase, 없으면 같은 브라우저 탭끼리만 연결되는 데모 모드.
//
// 데이터 구조 (Realtime Database)
//   classes/{room}/info               { teacher, attrs, arenaOpen, createdAt, title }
//   classes/{room}/students/{uid}     학생 요약 (이름, 접속, 마리수, 정답률 …)
//   saves/{code}                      학생 전체 기록 (이어하기 코드로 찾는다)

import type { Attr } from '../data/monsters';
import type { Saved } from '../game/store';

export interface ClassInfoDoc {
  teacher: string;
  attrs: Attr[];
  arenaOpen: boolean;
  showOthers?: boolean; // 다른 참가자 위치 보이기 (없으면 켜짐)
  createdAt: number;
  title?: string;
}

export interface StudentSummary {
  name: string;
  online: boolean;
  lastSeen: number;
  owned: number;
  kinds: number;
  correct: number;
  answered: number;
  byAttr: Partial<Record<Attr, [number, number]>>;
  tutorialDone: boolean;
  code: string;
  pvpWins: number;
  pvpPlayed: number;
  share?: ShareNode; // 도감 공유 (내 칸에만 쓴다)
}

// ---- 도감 공유 ----
//   classes/{room}/students/{uid}/share/req   내가 보낸 요청 { to, at }
//   classes/{room}/students/{uid}/share/ans   내가 받은 요청에 대한 답 { to, at, ok, far? }
//   classes/{room}/students/{uid}/share/dex   승인 뒤 상대에게 보여 주는 내 도감 { to, at, map: {종 id: 최고 레벨} }
// 학생은 자기 칸(students/{uid})에만 쓸 수 있으므로 보안 규칙을 바꾸지 않아도 된다.
export interface ShareNode {
  req?: { to: string; at: number } | null;
  ans?: { to: string; at: number; ok: boolean; far?: boolean } | null;
  dex?: { to: string; at: number; map: Record<string, number> } | null;
}
export type ShareKey = keyof ShareNode;

// ---- PvP 아레나 ----
//   classes/{room}/arena/queue/{uid}          대기열 { name, joinedAt }
//   classes/{room}/arena/matches/{matchId}    대전 { players, rounds, status, createdAt }
//   classes/{room}/arena/results/{id}         끝난 대전 결과
//   classes/{room}/pos/{uid}                  섬 위 위치 { x, z, n, t } (움직일 때만, 1초에 1번 정도)

export interface QueueEntry {
  name: string;
  joinedAt: number;
}

export interface TeamSlot {
  id: string; // 몬스터 종 id
  lv: number;
}

export interface MatchPlayer {
  name: string;
  team: (TeamSlot | string)[]; // 몬스터 3마리 (예전 기록은 id 문자열)
  rule?: number; // 판정 규칙 번호 (pvp/resolve.ts PVP_RULE). 없으면 옛 화면
}

/** 섬 위 다른 참가자 위치 */
export interface PlayerPos {
  x: number;
  z: number;
  n: string; // 이름
  t: number;
  b?: 'battle' | 'pvp'; // 야생 전투 중 / 아레나·대전 중 (없으면 섬을 돌아다니는 중)
  e?: number; // 마지막 감정 표현 번호 (game/emote.ts EMOTES)
  et?: number; // 감정 표현을 보낸 시각 (바뀌면 새 표현)
}

export interface RoundEntry {
  ready?: boolean;
  correct?: boolean;
  ms?: number; // 문제를 받고 답할 때까지 걸린 시간
  switchTo?: number; // 이번 라운드에 문제 대신 몬스터를 바꿨다 (팀 안의 번호)
}

export interface MatchDoc {
  players?: Record<string, MatchPlayer>;
  rounds?: Record<string, Record<string, RoundEntry>>;
  status?: string; // 'active' | 'done' | 'forfeit:<이긴 uid>' | 'left:<나간 uid>'
  createdAt?: number;
}

export interface MatchResult {
  matchId: string;
  names: string[];
  winner: string | null; // 이긴 학생 이름, 무승부면 null
  rounds: number;
  at: number;
}

export interface Backend {
  kind: 'firebase' | 'demo';
  uid: string;
  loadSave(code: string): Promise<Saved | null>;
  writeSave(code: string, data: Saved): Promise<void>;
  getClassInfo(room: string): Promise<ClassInfoDoc | null>;
  createClass(room: string, info: ClassInfoDoc): Promise<void>;
  updateClass(room: string, patch: Partial<ClassInfoDoc>): Promise<void>;
  watchClassInfo(room: string, cb: (info: ClassInfoDoc | null) => void): () => void;
  watchStudents(room: string, cb: (students: Record<string, StudentSummary>) => void): () => void;
  writeStudent(room: string, summary: StudentSummary): Promise<void>;
  updateStudent(room: string, patch: Partial<StudentSummary>): Promise<void>;
  /** 연결이 끊기면 서버가 online=false 로 바꾸게 한다 */
  setupPresence(room: string): void;

  queueJoin(room: string, name: string): Promise<void>;
  queueLeave(room: string): Promise<void>;
  watchQueue(room: string, cb: (q: Record<string, QueueEntry>) => void): () => void;
  matchSetPlayer(room: string, matchId: string, p: MatchPlayer): Promise<void>;
  matchSetRound(room: string, matchId: string, round: number, e: RoundEntry): Promise<void>;
  matchSetStatus(room: string, matchId: string, status: string): Promise<void>;
  watchMatch(room: string, matchId: string, cb: (m: MatchDoc | null) => void): () => void;
  watchMatches(room: string, cb: (m: Record<string, MatchDoc>) => void): () => void;
  pushResult(room: string, r: MatchResult): Promise<void>;
  watchResults(room: string, cb: (r: MatchResult[]) => void): () => void;

  /** 내 도감 공유 칸 쓰기 (null 이면 지움) */
  shareSet(room: string, key: ShareKey, value: ShareNode[ShareKey] | null): Promise<void>;

  posWrite(room: string, p: PlayerPos): Promise<void>;
  posClear(room: string): Promise<void>;
  watchPositions(room: string, cb: (all: Record<string, PlayerPos>) => void): () => void;
}

interface FirebaseWebConfig {
  apiKey: string;
  authDomain?: string;
  databaseURL?: string;
  projectId?: string;
  appId?: string;
}

/** Firebase 설정 찾기: 1) .env 의 VITE_FIREBASE_* 2) Firebase Hosting 의 /__/firebase/init.json */
async function findConfig(): Promise<FirebaseWebConfig | null> {
  const env = import.meta.env;
  if (env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_DATABASE_URL) {
    return {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      databaseURL: env.VITE_FIREBASE_DATABASE_URL,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    };
  }
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch('/__/firebase/init.json', { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!res.ok) return null;
    const cfg = (await res.json()) as FirebaseWebConfig;
    return cfg.apiKey && cfg.databaseURL ? cfg : null;
  } catch {
    return null;
  }
}

let pending: Promise<Backend> | null = null;

export function getBackend(): Promise<Backend> {
  if (!pending) {
    pending = (async () => {
      const cfg = await findConfig();
      if (cfg) {
        try {
          const { createFirebaseBackend } = await import('./firebaseBackend');
          return await createFirebaseBackend(cfg);
        } catch (e) {
          console.warn('Firebase 연결 실패, 데모 모드로 진행', e);
        }
      }
      const { createDemoBackend } = await import('./demoBackend');
      return createDemoBackend();
    })();
  }
  return pending;
}
