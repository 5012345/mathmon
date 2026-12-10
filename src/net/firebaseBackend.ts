import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getDatabase, get, limitToLast, onDisconnect, onValue, push, query, ref, remove, serverTimestamp, set, update } from 'firebase/database';
import type { Backend, ClassInfoDoc, MatchDoc, MatchResult, PlayerPos, QueueEntry, StudentSummary } from './backend';
import type { Saved } from '../game/store';

/** Firebase(익명 로그인 + Realtime Database) 연결 */
export async function createFirebaseBackend(config: {
  apiKey: string;
  authDomain?: string;
  databaseURL?: string;
  projectId?: string;
  appId?: string;
}): Promise<Backend> {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const cred = await signInAnonymously(auth);
  const uid = cred.user.uid;
  const db = getDatabase(app);
  let posReady = '';

  return {
    kind: 'firebase',
    uid,
    async loadSave(code) {
      const snap = await get(ref(db, `saves/${code}`));
      return snap.exists() ? (snap.val() as Saved) : null;
    },
    async writeSave(code, data) {
      await set(ref(db, `saves/${code}`), { ...data, owner: uid });
    },
    async getClassInfo(room) {
      const snap = await get(ref(db, `classes/${room}/info`));
      return snap.exists() ? (snap.val() as ClassInfoDoc) : null;
    },
    async createClass(room, info) {
      await set(ref(db, `classes/${room}/info`), info);
    },
    async updateClass(room, patch) {
      await update(ref(db, `classes/${room}/info`), patch);
    },
    watchClassInfo(room, cb) {
      return onValue(ref(db, `classes/${room}/info`), (s) => cb(s.exists() ? (s.val() as ClassInfoDoc) : null));
    },
    watchStudents(room, cb) {
      return onValue(ref(db, `classes/${room}/students`), (s) => cb((s.val() as Record<string, StudentSummary>) ?? {}));
    },
    async writeStudent(room, summary) {
      await set(ref(db, `classes/${room}/students/${uid}`), { ...summary, lastSeen: serverTimestamp() });
    },
    async updateStudent(room, patch) {
      await update(ref(db, `classes/${room}/students/${uid}`), { ...patch, lastSeen: serverTimestamp() });
    },
    setupPresence(room) {
      const me = ref(db, `classes/${room}/students/${uid}`);
      onValue(ref(db, '.info/connected'), (s) => {
        if (s.val() !== true) return;
        onDisconnect(me).update({ online: false, lastSeen: serverTimestamp() });
        update(me, { online: true, lastSeen: serverTimestamp() }).catch(() => {});
      });
    },

    async queueJoin(room, name) {
      const q = ref(db, `classes/${room}/arena/queue/${uid}`);
      await set(q, { name, joinedAt: serverTimestamp() });
      onDisconnect(q).remove();
    },
    async queueLeave(room) {
      await remove(ref(db, `classes/${room}/arena/queue/${uid}`));
    },
    watchQueue(room, cb) {
      return onValue(ref(db, `classes/${room}/arena/queue`), (s) => cb((s.val() as Record<string, QueueEntry>) ?? {}));
    },
    async matchSetPlayer(room, matchId, p) {
      await set(ref(db, `classes/${room}/arena/matches/${matchId}/players/${uid}`), p);
      await set(ref(db, `classes/${room}/arena/matches/${matchId}/createdAt`), serverTimestamp()).catch(() => {});
    },
    async matchSetRound(room, matchId, round, e) {
      await update(ref(db, `classes/${room}/arena/matches/${matchId}/rounds/r${round}/${uid}`), e);
    },
    async matchSetStatus(room, matchId, status) {
      await set(ref(db, `classes/${room}/arena/matches/${matchId}/status`), status);
    },
    watchMatch(room, matchId, cb) {
      return onValue(ref(db, `classes/${room}/arena/matches/${matchId}`), (s) => cb(s.exists() ? (s.val() as MatchDoc) : null));
    },
    watchMatches(room, cb) {
      return onValue(ref(db, `classes/${room}/arena/matches`), (s) => cb((s.val() as Record<string, MatchDoc>) ?? {}));
    },
    async pushResult(room, r) {
      await push(ref(db, `classes/${room}/arena/results`), r);
    },
    async posWrite(room, p) {
      const r = ref(db, `classes/${room}/pos/${uid}`);
      if (posReady !== room) {
        posReady = room;
        onDisconnect(r).remove();
      }
      await set(r, p);
    },
    async shareSet(room, key, value) {
      await set(ref(db, `classes/${room}/students/${uid}/share/${key}`), value ?? null);
    },
    async posClear(room) {
      await remove(ref(db, `classes/${room}/pos/${uid}`));
    },
    watchPositions(room, cb) {
      return onValue(ref(db, `classes/${room}/pos`), (s) => cb((s.val() as Record<string, PlayerPos>) ?? {}));
    },
    watchResults(room, cb) {
      return onValue(query(ref(db, `classes/${room}/arena/results`), limitToLast(30)), (s) =>
        cb(Object.values((s.val() as Record<string, MatchResult>) ?? {})),
      );
    },
  };
}
