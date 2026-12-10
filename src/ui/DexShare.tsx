import { useEffect, useRef } from 'react';
import { ATTRS, ATTR_COLOR, MONSTERS } from '../data/monsters';
import { useGame } from '../game/store';
import { headScreen } from '../game/ShareAnchors';
import { SHARE_TIMEOUT, answerIncoming, cancelOutgoing, closeView, requestShare, useShare, type Dex } from '../net/dexShare';
import MonsterSprite from './MonsterSprite';

/** 가까운 친구 머리 위 '도감 공유' 버튼 (화면 좌표는 매 프레임 ShareAnchors 가 계산) */
function NearButtons({ near }: { near: { uid: string; name: string; busy?: 'battle' | 'pvp' }[] }) {
  const refs = useRef(new Map<string, HTMLDivElement>());
  useEffect(() => {
    let id = 0;
    const tick = () => {
      for (const [uid, el] of refs.current) {
        const p = headScreen.get(uid);
        if (p) el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <>
      {near.map((n) => (
        <div
          key={n.uid}
          ref={(el) => {
            if (el) refs.current.set(n.uid, el);
            else refs.current.delete(n.uid);
          }}
          className="absolute left-0 top-0 z-20"
          style={{ transform: 'translate(-9999px, -9999px)' }}
        >
          {n.busy ? (
            <button
              disabled
              aria-label={`${n.name}님은 ${n.busy === 'pvp' ? '대전' : '전투'} 중이라 도감 공유를 할 수 없어요`}
              className="min-h-11 whitespace-nowrap rounded-full border-2 border-white bg-slate-400 px-4 text-base font-bold text-white shadow"
            >
              {n.busy === 'pvp' ? '🏟 대전 중' : '⚔ 전투 중'} · 공유 불가
            </button>
          ) : (
            <button
              onClick={() => requestShare(n.uid)}
              aria-label={`${n.name}님에게 도감 공유 요청`}
              className="anim-pop min-h-11 whitespace-nowrap rounded-full border-2 border-white bg-orange-500 px-4 font-game text-lg text-white shadow-lg active:scale-95"
            >
              📖 도감 공유
            </button>
          )}
        </div>
      ))}
    </>
  );
}

function Countdown({ since }: { since: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const id = setInterval(() => {
      if (ref.current) ref.current.textContent = `${Math.max(0, Math.ceil((SHARE_TIMEOUT - (Date.now() - since)) / 1000))}초`;
    }, 250);
    return () => clearInterval(id);
  }, [since]);
  return <span ref={ref} className="tabular-nums" />;
}

/** 상대 도감 (내 도감에 없는 몬스터는 표시) */
function SharedDex({ name, dex, onClose }: { name: string; dex: Dex | null; onClose: () => void }) {
  const mine = useGame((s) => s.owned);
  const myKinds = new Set(mine.map((o) => o.id));
  const list = dex ? MONSTERS.filter((m) => dex[m.id]).sort((a, b) => ATTRS.indexOf(a.attr) - ATTRS.indexOf(b.attr)) : [];
  const newForMe = list.filter((m) => !myKinds.has(m.id)).length;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4" role="dialog" aria-modal="true" aria-label={`${name}님의 도감`}>
      <div className="anim-pop flex max-h-full w-full max-w-3xl flex-col rounded-3xl border-4 border-slate-800 bg-white shadow-[0_8px_0_#1d2430]">
        <div className="flex items-center justify-between gap-3 border-b-2 border-slate-200 px-5 py-3">
          <div>
            <h2 className="font-game text-3xl text-orange-600">{name}님의 도감</h2>
            {dex && (
              <p className="text-base text-slate-600">
                {list.length}종 / {MONSTERS.length}종 · 내 도감에 없는 몬스터 {newForMe}종
              </p>
            )}
          </div>
          <button onClick={onClose} className="min-h-12 rounded-2xl bg-slate-800 px-6 font-game text-xl text-white">
            닫기
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5" style={{ touchAction: 'pan-y' }}>
          {!dex ? (
            <p className="py-10 text-center text-lg text-slate-600">{name}님의 도감을 받는 중…</p>
          ) : list.length === 0 ? (
            <p className="py-10 text-center text-lg text-slate-600">아직 잡은 몬스터가 없어요.</p>
          ) : (
            <div className="grid grid-cols-3 gap-3 lg:grid-cols-4">
              {list.map((m) => {
                const isNew = !myKinds.has(m.id);
                return (
                  <div key={m.id} className={`relative flex flex-col items-center rounded-2xl border-2 p-2 ${isNew ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`}>
                    {isNew && <span className="absolute right-1.5 top-1.5 rounded-full bg-amber-400 px-2 text-sm font-bold text-amber-950">내게 없음</span>}
                    <MonsterSprite monster={m} size={64} />
                    <div className="font-game text-lg text-slate-900">{m.name}</div>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 text-base text-slate-600">
                      <span className="whitespace-nowrap rounded-full px-2 text-sm font-bold text-white" style={{ background: ATTR_COLOR[m.attr] }}>
                        {m.attr}
                      </span>
                      <span className="whitespace-nowrap">{m.grade}</span>
                    </div>
                    <div className="font-game text-lg text-orange-600">최고 Lv.{dex[m.id]}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 섬 화면의 도감 공유: 버튼 · 요청 대기 · 받은 요청 · 상대 도감 */
export default function DexShare({ hideButtons = false }: { hideButtons?: boolean }) {
  const s = useShare();
  return (
    <>
      {!hideButtons && !s.outgoing && !s.incoming && !s.view && <NearButtons near={s.near} />}

      {s.outgoing && (
        <div className="absolute inset-x-0 top-20 z-30 flex justify-center px-4" role="status">
          <div className="anim-pop flex items-center gap-3 rounded-2xl border-2 border-orange-300 bg-white/95 px-4 py-2 text-base text-slate-800 shadow-lg">
            <span>
              <b>{s.outgoing.name}</b>님에게 도감 공유를 요청했어요… <Countdown since={s.outgoing.since} />
            </span>
            <button onClick={() => cancelOutgoing()} className="min-h-11 rounded-xl border-2 border-slate-300 px-4 font-bold text-slate-700">
              취소
            </button>
          </div>
        </div>
      )}

      {s.incoming && (
        <div className="pointer-events-none absolute inset-x-0 top-20 z-40 flex justify-center p-4" role="alertdialog" aria-label="도감 공유 요청">
          <div className="anim-pop pointer-events-auto w-full max-w-md rounded-3xl border-4 border-slate-800 bg-white p-6 text-center shadow-[0_8px_0_#1d2430]">
            <div className="text-5xl">📖</div>
            <p className="mt-2 font-game text-2xl text-slate-900">{s.incoming.name}님이 도감을 공유하고자 합니다.</p>
            <p className="mt-1 text-base text-slate-600">
              승인하면 서로가 모은 몬스터의 종류와 레벨을 볼 수 있어요. (<Countdown since={s.incoming.since} /> 뒤 자동 취소)
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button onClick={() => answerIncoming(false)} className="min-h-14 rounded-2xl border-2 border-slate-300 font-game text-xl text-slate-700">
                거부
              </button>
              <button onClick={() => answerIncoming(true)} className="min-h-14 rounded-2xl bg-orange-500 font-game text-xl text-white">
                승인
              </button>
            </div>
          </div>
        </div>
      )}

      {s.view && <SharedDex name={s.view.name} dex={s.view.dex} onClose={closeView} />}
    </>
  );
}
