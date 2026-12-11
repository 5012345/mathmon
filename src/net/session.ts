// 학생 쪽 연결: 기록 서버 저장(이어하기), 수업 방 참여, 접속 상태와 요약을 교사 콘솔로 보내기

import { randomName } from '../data/names';
import {
  TUTORIAL_DONE,
  getState,
  replaceSave,
  savedPart,
  setSaveHook,
  setState,
  subscribe,
  notify,
  type GameState,
  type Saved,
} from '../game/store';
import { getBackend, type Backend, type StudentSummary } from './backend';
import { playerState } from '../game/Player';
import { clearOthers, setOthers } from './others';
import { startDexShare } from './dexShare';
import { setEmoteSender } from '../game/emote';

const POS_INTERVAL = 800; // 움직이는 동안 위치를 보내는 간격(ms)
const POS_HEARTBEAT = 15000; // 가만히 있어도 이 간격으로 한 번 (접속 표시 유지)

const SAVE_DELAY = 1500;
const SUMMARY_DELAY = 2000;

function summaryOf(s: GameState): StudentSummary {
  const kinds = new Set(s.owned.map((o) => o.id)).size;
  return {
    name: s.playerName,
    online: true,
    lastSeen: Date.now(),
    owned: s.owned.length,
    kinds,
    correct: s.correctTotal,
    answered: s.answeredTotal,
    byAttr: s.attrStats,
    tutorialDone: s.tutorialStep >= TUTORIAL_DONE,
    code: s.saveCode,
    pvpWins: s.pvpWins ?? 0,
    pvpPlayed: s.pvpPlayed ?? 0,
  };
}

let started = false;
let backendRef: Backend | null = null;

/** 대전 화면에서 쓰는 연결 (수업 방에 들어가 있을 때만) */
export function sessionBackend(): Backend | null {
  return backendRef;
}

/** 앱 시작 시 한 번. room 이 있으면(QR로 들어오면) 그 수업 방에 참여한다 */
export async function startSession(room: string | null) {
  if (started) return;
  started = true;
  setState({ net: 'connecting' }, false);
  let be: Backend;
  try {
    be = await getBackend();
  } catch {
    setState({ net: 'offline' }, false);
    return;
  }
  setState({ net: be.kind === 'firebase' ? 'online' : 'demo' }, false);
  backendRef = be;

  // 기록 저장: 바뀔 때마다 잠시 모았다가 한 번에
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  setSaveHook((saved: Saved) => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      be.writeSave(saved.saveCode, saved).catch(() => {});
    }, SAVE_DELAY);
  });
  be.writeSave(getState().saveCode, savedPart()).catch(() => {});

  if (!room) return;
  const info = await be.getClassInfo(room).catch(() => null);
  if (!info) {
    notify(`수업 방 ${room}을(를) 찾을 수 없어요. 선생님 화면의 QR을 다시 찍어 주세요.`, 'warn');
    return;
  }
  setState({ classInfo: { room, attrs: info.attrs, arenaOpen: info.arenaOpen, title: info.title, showOthers: info.showOthers !== false } }, false);

  // 같은 반에 같은 이름이 있으면 다른 이름으로 바꾼다
  await new Promise<void>((resolve) => {
    let done = false;
    const off = be.watchStudents(room, (students) => {
      if (done) return;
      done = true;
      queueMicrotask(() => off());
      const taken = Object.entries(students)
        .filter(([uid]) => uid !== be.uid)
        .map(([, st]) => st.name);
      if (taken.includes(getState().playerName)) setState({ playerName: randomName(taken) });
      resolve();
    });
  });

  await be.writeStudent(room, summaryOf(getState())).catch(() => {});
  be.setupPresence(room);
  startDexShare(be, room);
  notify(`${getState().playerName}, 수업 방 ${room}에 들어왔어요!`);

  // 다른 참가자 위치: 선생님이 켜 두었을 때만 주고받는다
  let offPos: (() => void) | null = null;
  let lastX = NaN;
  let lastZ = NaN;
  let lastSent = 0;
  let lastBusy: string | undefined;
  function syncPositions() {
    const on = getState().classInfo?.showOthers !== false;
    if (on && !offPos) {
      offPos = be.watchPositions(room!, (all) => setOthers(all, be.uid));
    } else if (!on && offPos) {
      offPos();
      offPos = null;
      clearOthers();
      be.posClear(room!).catch(() => {});
    }
  }
  syncPositions();
  // 감정 표현은 위치와 함께 바로 보낸다 (전투 중에는 섬 화면이 아니라 보낼 수 없다)
  setEmoteSender((e, et) => {
    const s = getState();
    if (s.classInfo?.showOthers === false || s.mode !== 'field') return;
    lastX = playerState.x;
    lastZ = playerState.z;
    lastSent = Date.now();
    be.posWrite(room!, { x: Math.round(playerState.x * 10) / 10, z: Math.round(playerState.z * 10) / 10, n: s.playerName, t: lastSent, e, et }).catch(() => {});
  });
  setInterval(() => {
    const s = getState();
    if (s.classInfo?.showOthers === false) return;
    // 전투·대전 중이면 한 번 알리고(친구 화면에서 도감 공유가 꺼진다), 그동안은 보내지 않는다
    const busy = s.mode === 'encounter' || s.mode === 'battle' ? 'battle' : s.mode === 'arena' || s.mode === 'pvp' ? 'pvp' : undefined;
    const busyChanged = busy !== lastBusy;
    if (busy && !busyChanged) return;
    const moved = Math.hypot(playerState.x - lastX, playerState.z - lastZ) > 0.15 || Number.isNaN(lastX);
    const now = Date.now();
    if (!moved && !busyChanged && now - lastSent < POS_HEARTBEAT) return;
    lastBusy = busy;
    lastX = playerState.x;
    lastZ = playerState.z;
    lastSent = now;
    be.posWrite(room!, { x: Math.round(playerState.x * 10) / 10, z: Math.round(playerState.z * 10) / 10, n: s.playerName, t: now, ...(busy ? { b: busy } : {}) }).catch(() => {});
  }, POS_INTERVAL);

  be.watchClassInfo(room, (doc) => {
    if (!doc) return;
    const prev = getState().classInfo;
    setState({ classInfo: { room, attrs: doc.attrs ?? [], arenaOpen: !!doc.arenaOpen, title: doc.title, showOthers: doc.showOthers !== false } }, false);
    if (prev && prev.arenaOpen !== !!doc.arenaOpen) notify(doc.arenaOpen ? '선생님이 아레나 섬을 열었어요!' : '선생님이 아레나 섬을 닫았어요.');
    syncPositions();
    if (prev && prev.attrs.join() !== (doc.attrs ?? []).join()) notify(`야생에서 나오는 속성이 바뀌었어요: ${(doc.attrs ?? []).join(', ')}`);
  });

  // 요약 보내기: 기록이 바뀔 때 잠시 모았다가
  let sumTimer: ReturnType<typeof setTimeout> | null = null;
  let last = '';
  subscribe(() => {
    if (sumTimer) return;
    sumTimer = setTimeout(() => {
      sumTimer = null;
      const sum = summaryOf(getState());
      const key = JSON.stringify({ ...sum, lastSeen: 0 });
      if (key === last) return;
      last = key;
      be.updateStudent(room, sum).catch(() => {});
    }, SUMMARY_DELAY);
  });
}

/** 이어하기 코드로 다른 기기의 기록 불러오기 */
export async function restoreFromCode(code: string): Promise<'ok' | 'notfound' | 'error'> {
  try {
    const be = await getBackend();
    const saved = await be.loadSave(code.trim().toUpperCase());
    if (!saved || !saved.saveCode) return 'notfound';
    replaceSave(saved);
    return 'ok';
  } catch {
    return 'error';
  }
}

