// 도감 공유: 섬에서 가까이 있는 친구에게 요청 → 친구가 승인하면 서로의 도감(종류·최고 레벨)을 본다.
//
// 흐름 (A가 B에게 요청)
//   1. A: 내 칸 share/req = { to: B, at }
//   2. B: 'A님이 도감을 공유하고자 합니다' → 승인이면 share/ans = { to: A, at, ok: true } + share/dex = 내 도감
//                                          거부면 share/ans = { ok: false }
//   3. A: B의 ans 를 보고, 승인이면 내 share/dex 를 쓰고 B의 도감을 연다. B도 A의 dex 를 받으면 연다.
// 자동 취소: 답이 없으면 20초, 둘 중 한 명이 3칸보다 멀어지면 바로.
// 시간은 기기마다 시계가 다를 수 있어서, 요청을 '처음 본 때'를 각자 기기 시계로 잰다.

import { useSyncExternalStore } from 'react';
import { getState, notify } from '../game/store';
import { playerState } from '../game/Player';
import { others } from './others';
import type { Backend, ShareNode, StudentSummary } from './backend';

export const SHARE_SHOW_RADIUS = 1.5; // 이 거리(칸) 안의 친구 머리 위에 '도감 공유' 버튼
export const SHARE_CANCEL_RADIUS = 3; // 요청 중 이보다 멀어지면 자동 취소
export const SHARE_TIMEOUT = 20000; // 답이 없으면 자동 취소(ms)
export const SHARE_COOLDOWN = 30000; // 거부·취소된 친구에게 다시 요청하기까지(ms)
const DEX_WAIT = 10000; // 승인 뒤 상대 도감이 이 시간 안에 안 오면 닫는다

export type Dex = Record<string, number>; // 종 id → 최고 레벨

export interface ShareUi {
  near: { uid: string; name: string; busy?: 'battle' | 'pvp' }[]; // 버튼을 띄울 친구 (busy 면 회색으로 꺼진 버튼)
  outgoing: { to: string; name: string; at: number; since: number } | null;
  incoming: { from: string; name: string; at: number; since: number } | null;
  view: { uid: string; name: string; at: number; dex: Dex | null; since: number } | null;
}

let ui: ShareUi = { near: [], outgoing: null, incoming: null, view: null };
const listeners = new Set<() => void>();
function set(patch: Partial<ShareUi>) {
  ui = { ...ui, ...patch };
  listeners.forEach((l) => l());
}
export function useShare(): ShareUi {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ui,
  );
}

let be: Backend | null = null;
let room = '';
let students: Record<string, StudentSummary> = {};
const handled = new Set<string>(); // 이미 답한(또는 무시한) 요청 `${uid}:${at}`
const cooldown = new Map<string, number>(); // uid → 다시 요청 가능한 시각

const nameOf = (uid: string) => students[uid]?.name ?? others.get(uid)?.name ?? '친구';
const shareOf = (uid: string): ShareNode => students[uid]?.share ?? {};
function distTo(uid: string): number | null {
  const o = others.get(uid);
  return o ? Math.hypot(o.x - playerState.x, o.z - playerState.z) : null;
}
function myDex(): Dex {
  const map: Dex = {};
  for (const o of getState().owned) map[o.id] = Math.max(map[o.id] ?? 0, o.lv ?? 1);
  return map;
}
const write = (key: keyof ShareNode, value: ShareNode[keyof ShareNode] | null) => {
  if (be) be.shareSet(room, key, value).catch(() => {});
};

/** 수업 방에 들어온 뒤 한 번 */
export function startDexShare(backend: Backend, r: string) {
  be = backend;
  room = r;
  backend.watchStudents(r, (all) => {
    students = all;
    step();
  });
  setInterval(step, 250);
}

export function requestShare(uid: string) {
  if (!be || ui.outgoing || ui.view || getState().mode !== 'field' || others.get(uid)?.busy) return;
  const at = Date.now();
  write('req', { to: uid, at });
  set({ outgoing: { to: uid, name: nameOf(uid), at, since: Date.now() } });
}

export function cancelOutgoing(msg?: string) {
  const out = ui.outgoing;
  if (!out) return;
  write('req', null);
  cooldown.set(out.to, Date.now() + SHARE_COOLDOWN);
  set({ outgoing: null });
  if (msg) notify(msg, 'warn');
}

export function answerIncoming(ok: boolean, far = false) {
  const inc = ui.incoming;
  if (!inc) return;
  handled.add(`${inc.from}:${inc.at}`);
  write('ans', { to: inc.from, at: inc.at, ok, ...(far ? { far: true } : {}) });
  if (ok) {
    write('dex', { to: inc.from, at: inc.at, map: myDex() });
    set({ incoming: null, view: { uid: inc.from, name: inc.name, at: inc.at, dex: null, since: Date.now() } });
  } else {
    set({ incoming: null });
  }
}

export function closeView() {
  write('dex', null);
  write('ans', null);
  set({ view: null });
}

function step() {
  if (!be) return;
  const me = be.uid;
  const now = Date.now();
  const mode = getState().mode;

  // 1. 내가 보낸 요청
  const out = ui.outgoing;
  if (out) {
    const ans = shareOf(out.to).ans;
    const d = distTo(out.to);
    if (ans && ans.to === me && ans.at === out.at) {
      write('req', null);
      if (ans.ok) {
        write('dex', { to: out.to, at: out.at, map: myDex() });
        const theirs = shareOf(out.to).dex;
        set({
          outgoing: null,
          view: { uid: out.to, name: out.name, at: out.at, dex: theirs && theirs.to === me && theirs.at === out.at ? theirs.map ?? {} : null, since: now },
        });
      } else {
        cooldown.set(out.to, now + SHARE_COOLDOWN);
        set({ outgoing: null });
        notify(ans.far ? `${out.name}님과 멀어져서 도감 공유가 취소됐어요.` : `${out.name}님이 도감 공유를 거부했어요.`, 'warn');
      }
    } else if (others.get(out.to)?.busy) {
      cancelOutgoing(`${out.name}님이 ${others.get(out.to)?.busy === 'pvp' ? '대전' : '전투'}을 시작해서 도감 공유가 취소됐어요.`);
    } else if (now - out.since > SHARE_TIMEOUT) {
      cancelOutgoing(`${out.name}님이 답하지 않아 도감 공유가 취소됐어요.`);
    } else if (d !== null && d > SHARE_CANCEL_RADIUS) {
      cancelOutgoing(`${out.name}님과 멀어져서 도감 공유가 취소됐어요.`);
    } else if (!students[out.to]) {
      cancelOutgoing(`${out.name}님이 나가서 도감 공유가 취소됐어요.`);
    }
  }

  // 2. 나에게 온 요청
  const inc = ui.incoming;
  if (inc) {
    const req = shareOf(inc.from).req;
    const d = distTo(inc.from);
    if (!req || req.to !== me || req.at !== inc.at) {
      handled.add(`${inc.from}:${inc.at}`);
      set({ incoming: null });
      notify(d !== null && d > SHARE_CANCEL_RADIUS ? `${inc.name}님과 멀어져서 도감 공유가 취소됐어요.` : `${inc.name}님이 도감 공유 요청을 취소했어요.`);
    } else if (d !== null && d > SHARE_CANCEL_RADIUS) {
      answerIncoming(false, true);
      notify(`${inc.name}님과 멀어져서 도감 공유가 취소됐어요.`, 'warn');
    } else if (now - inc.since > SHARE_TIMEOUT || mode !== 'field') {
      handled.add(`${inc.from}:${inc.at}`);
      set({ incoming: null });
    }
  } else if (mode === 'field' && !ui.view) {
    for (const [uid, st] of Object.entries(students)) {
      const req = st.share?.req;
      if (uid === me || !req || req.to !== me || handled.has(`${uid}:${req.at}`)) continue;
      // 서로 동시에 요청했다면 uid 가 작은 쪽이 자기 요청을 거두고 상대 요청에 답한다
      if (ui.outgoing?.to === uid) {
        if (me < uid) {
          write('req', null);
          set({ outgoing: null });
        } else continue;
      }
      set({ incoming: { from: uid, name: st.name, at: req.at, since: now } });
      break;
    }
  }

  // 3. 상대 도감 기다리기
  const view = ui.view;
  if (view && !view.dex) {
    const theirs = shareOf(view.uid).dex;
    if (theirs && theirs.to === me && theirs.at === view.at) set({ view: { ...view, dex: theirs.map ?? {} } });
    else if (now - view.since > DEX_WAIT) {
      closeView();
      notify(`${view.name}님의 도감을 받지 못했어요. 다시 시도해 주세요.`, 'warn');
    }
  }

  // 4. 버튼을 띄울 가까운 친구
  const busy = !!(ui.outgoing || ui.incoming || ui.view) || mode !== 'field';
  const near: ShareUi['near'] = [];
  if (!busy) {
    for (const o of others.values()) {
      if ((cooldown.get(o.uid) ?? 0) > now) continue;
      if (Math.hypot(o.x - playerState.x, o.z - playerState.z) <= SHARE_SHOW_RADIUS) near.push({ uid: o.uid, name: o.name, busy: o.busy });
    }
  }
  const key = (l: ShareUi['near']) => l.map((n) => `${n.uid}${n.busy ?? ''}`).join();
  if (key(near) !== key(ui.near)) set({ near });
}

if (import.meta.env.MODE === 'check') {
  (window as unknown as { __share: () => object }).__share = () => ({
    ui,
    me: { x: playerState.x, z: playerState.z },
    others: [...others.values()].map((o) => ({ uid: o.uid, x: o.x, z: o.z, busy: o.busy })),
  });
}
