// 데모 모드: Firebase 없이 같은 브라우저의 탭끼리만 연결된다 (미리보기, 개발용).
// localStorage 에 저장하고, 다른 탭의 변경은 storage 이벤트로, 같은 탭의 변경은 BroadcastChannel 로 알린다.

import type { Backend, ClassInfoDoc, MatchDoc, MatchResult, PlayerPos, QueueEntry, RoundEntry, StudentSummary } from './backend';
import type { Saved } from '../game/store';
import { randomCode } from '../data/names';

const P = 'mmi-demo:';
const UID_KEY = 'mmi-demo-uid';

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(P + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

const channel = (() => {
  try {
    return new BroadcastChannel('mmi-demo');
  } catch {
    return null;
  }
})();
const localListeners = new Set<(key: string) => void>();

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(P + key, JSON.stringify(value));
  } catch {
    /* 무시 */
  }
  localListeners.forEach((l) => l(key));
  channel?.postMessage(key);
}

function watch(prefix: string, fire: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith(P + prefix)) fire();
  };
  const onLocal = (key: string) => {
    if (key.startsWith(prefix)) fire();
  };
  const onMsg = (e: MessageEvent) => {
    if (typeof e.data === 'string' && e.data.startsWith(prefix)) fire();
  };
  window.addEventListener('storage', onStorage);
  localListeners.add(onLocal);
  channel?.addEventListener('message', onMsg);
  fire();
  return () => {
    window.removeEventListener('storage', onStorage);
    localListeners.delete(onLocal);
    channel?.removeEventListener('message', onMsg);
  };
}

/** prefix 아래 문서들을 {마지막 경로: 값} 으로 모으기 */
function collect<T>(path: string): Record<string, T> {
  const out: Record<string, T> = {};
  const prefix = `${P}${path}/`;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(prefix) && !k.slice(prefix.length).includes('/')) {
      const v = read<T>(k.slice(P.length));
      if (v) out[k.slice(prefix.length)] = v;
    }
  }
  return out;
}

const studentsOf = (room: string) => collect<StudentSummary>(`classes/${room}/students`);

/** prefix 아래의 모든 키를 경로대로 이어 붙여 하나의 객체로 (Firebase 의 하위 트리처럼) */
function assemble(path: string): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  const prefix = `${P}${path}/`;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(prefix)) continue;
    const parts = k.slice(prefix.length).split('/');
    let node = root;
    for (const part of parts.slice(0, -1)) {
      if (typeof node[part] !== 'object' || node[part] === null) node[part] = {};
      node = node[part] as Record<string, unknown>;
    }
    node[parts.at(-1)!] = read(k.slice(P.length));
  }
  return root;
}

function removeKey(key: string) {
  try {
    localStorage.removeItem(P + key);
  } catch {
    /* 무시 */
  }
  localListeners.forEach((l) => l(key));
  channel?.postMessage(key);
}

export function createDemoBackend(): Backend {
  // 탭마다 다른 학생처럼 보이도록 uid 는 탭(sessionStorage) 단위
  let uid = '';
  try {
    uid = sessionStorage.getItem(UID_KEY) ?? '';
    if (!uid) {
      uid = `demo-${randomCode(8)}`;
      sessionStorage.setItem(UID_KEY, uid);
    }
  } catch {
    uid = `demo-${randomCode(8)}`;
  }
  const studentKey = (room: string) => `classes/${room}/students/${uid}`;

  return {
    kind: 'demo',
    uid,
    async loadSave(code) {
      return read<Saved>(`saves/${code}`);
    },
    async writeSave(code, data) {
      write(`saves/${code}`, data);
    },
    async getClassInfo(room) {
      return read<ClassInfoDoc>(`classes/${room}/info`);
    },
    async createClass(room, info) {
      write(`classes/${room}/info`, info);
    },
    async updateClass(room, patch) {
      const cur = read<ClassInfoDoc>(`classes/${room}/info`);
      if (cur) write(`classes/${room}/info`, { ...cur, ...patch });
    },
    watchClassInfo(room, cb) {
      return watch(`classes/${room}/info`, () => cb(read<ClassInfoDoc>(`classes/${room}/info`)));
    },
    watchStudents(room, cb) {
      return watch(`classes/${room}/students`, () => cb(studentsOf(room)));
    },
    async writeStudent(room, summary) {
      write(studentKey(room), { ...summary, lastSeen: Date.now() });
    },
    async updateStudent(room, patch) {
      const cur = read<StudentSummary>(studentKey(room));
      if (cur) write(studentKey(room), { ...cur, ...patch, lastSeen: Date.now() });
    },
    setupPresence(room) {
      // 탭을 닫으면 접속 끊김으로 표시
      window.addEventListener('pagehide', () => {
        const cur = read<StudentSummary>(studentKey(room));
        if (cur) write(studentKey(room), { ...cur, online: false, lastSeen: Date.now() });
        removeKey(`classes/${room}/arena/queue/${uid}`);
        removeKey(`classes/${room}/pos/${uid}`);
      });
    },

    async queueJoin(room, name) {
      write(`classes/${room}/arena/queue/${uid}`, { name, joinedAt: Date.now() });
    },
    async queueLeave(room) {
      removeKey(`classes/${room}/arena/queue/${uid}`);
    },
    watchQueue(room, cb) {
      return watch(`classes/${room}/arena/queue`, () => cb(collect<QueueEntry>(`classes/${room}/arena/queue`)));
    },
    // 대전 기록은 Firebase 처럼 학생별로 다른 칸에 나눠 쓴다 (동시에 써도 서로 덮어쓰지 않게)
    async matchSetPlayer(room, matchId, p) {
      const key = `classes/${room}/arena/matches/${matchId}`;
      write(`${key}/players/${uid}`, p);
      write(`${key}/createdAt`, Date.now());
    },
    async matchSetRound(room, matchId, round, e) {
      const key = `classes/${room}/arena/matches/${matchId}/rounds/r${round}/${uid}`;
      write(key, { ...(read<RoundEntry>(key) ?? {}), ...e });
    },
    async matchSetStatus(room, matchId, status) {
      write(`classes/${room}/arena/matches/${matchId}/status`, status);
    },
    watchMatch(room, matchId, cb) {
      const key = `classes/${room}/arena/matches/${matchId}`;
      return watch(key, () => {
        const doc = assemble(key) as MatchDoc;
        cb(Object.keys(doc).length ? doc : null);
      });
    },
    watchMatches(room, cb) {
      const key = `classes/${room}/arena/matches`;
      return watch(key, () => cb(assemble(key) as Record<string, MatchDoc>));
    },
    async posWrite(room, p) {
      write(`classes/${room}/pos/${uid}`, p);
    },
    async shareSet(room, key, value) {
      const cur = read<StudentSummary>(studentKey(room));
      if (!cur) return;
      const share = { ...(cur.share ?? {}), [key]: value ?? null };
      write(studentKey(room), { ...cur, share });
    },
    async posClear(room) {
      removeKey(`classes/${room}/pos/${uid}`);
    },
    watchPositions(room, cb) {
      return watch(`classes/${room}/pos`, () => cb(collect<PlayerPos>(`classes/${room}/pos`)));
    },
    async pushResult(room, r) {
      write(`classes/${room}/arena/results/${Date.now()}-${randomCode(4)}`, r);
    },
    watchResults(room, cb) {
      return watch(`classes/${room}/arena/results`, () => cb(Object.values(collect<MatchResult>(`classes/${room}/arena/results`))));
    },
  };
}
