import { useEffect, useRef, useState } from 'react';
import { EMOTES, EMOTE_KEYS, EMOTE_LABELS, EMOTE_SHOW_MS, sendEmote, useMyEmote } from '../game/emote';
import { headScreen } from '../game/ShareAnchors';
import { others, useOthersVersion } from '../net/others';
import { useShare } from '../net/dexShare';

/** 머리 위 말풍선 하나 (위치는 rAF 로 직접 옮긴다) */
function Bubble({ uid, emoji, lift }: { uid: string; emoji: string; lift: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const p = headScreen.get(uid);
      if (p && ref.current) ref.current.style.transform = `translate(${p.x}px, ${p.y - lift}px) translate(-50%, -100%)`;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [uid, lift]);
  return (
    <div ref={ref} className="pointer-events-none absolute left-0 top-0 z-20" style={{ transform: 'translate(-9999px, -9999px)' }} aria-hidden>
      <div className="anim-pop relative rounded-2xl border-2 border-slate-800 bg-white px-2.5 py-1 text-4xl leading-none shadow-lg">
        {emoji}
        <span className="absolute -bottom-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-slate-800 bg-white" />
      </div>
    </div>
  );
}

/** 나와 친구들 머리 위 감정 말풍선 */
export function EmoteBubbles() {
  const mine = useMyEmote();
  useOthersVersion();
  const near = useShare().near;
  const [, setNow] = useState(0);
  // 말풍선이 사라질 때 다시 그리기
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const now = Date.now();
  const nearSet = new Set(near.map((n) => n.uid));
  return (
    <>
      {mine && now - mine.at < EMOTE_SHOW_MS && <Bubble key={`me${mine.at}`} uid="me" emoji={EMOTES[mine.i]} lift={6} />}
      {[...others.values()]
        .filter((o) => o.emote !== undefined && o.emoteAt && now - o.emoteAt < EMOTE_SHOW_MS && !o.busy)
        .map((o) => (
          // 도감 공유 버튼이 떠 있으면 그 위로 올린다
          <Bubble key={`${o.uid}${o.emoteKey}`} uid={o.uid} emoji={EMOTES[o.emote!] ?? '❓'} lift={nearSet.has(o.uid) ? 52 : 6} />
        ))}
    </>
  );
}

/** 화면 아래 '감정' 버튼 + 키보드 1~9·0 */
export function EmoteBar() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const i = EMOTE_KEYS.indexOf(e.key);
      if (i >= 0) sendEmote(i);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-col items-center gap-2">
      {open && (
        <div className="anim-pop pointer-events-auto grid grid-cols-5 gap-1.5 rounded-3xl border-2 border-slate-800 bg-white/95 p-2 shadow-lg" role="toolbar" aria-label="감정 표현">
          {EMOTES.map((em, i) => (
            <button
              key={em}
              onClick={() => {
                sendEmote(i);
                setOpen(false);
              }}
              aria-label={`${EMOTE_LABELS[i]} (키보드 ${EMOTE_KEYS[i]})`}
              className="relative flex h-14 w-14 items-center justify-center rounded-2xl text-3xl hover:bg-amber-100 active:scale-90"
            >
              {em}
              <span className="absolute bottom-0.5 right-1 text-xs font-bold text-slate-400">{EMOTE_KEYS[i]}</span>
            </button>
          ))}
        </div>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`pointer-events-auto min-h-12 rounded-full border-2 border-slate-800 px-5 font-game text-lg shadow active:scale-95 ${open ? 'bg-slate-800 text-white' : 'bg-white text-slate-800'}`}
      >
        {open ? '닫기' : '😀 감정'}
      </button>
    </div>
  );
}
