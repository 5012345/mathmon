import { ATTRS, ATTR_COLOR, MONSTERS, maxHp } from '../data/monsters';
import { useState } from 'react';
import { ARENA_MIN_KINDS, kindsCount, useGame } from '../game/store';
import TeamPicker from './TeamPicker';
import MonsterSprite from './MonsterSprite';

/** 간단 도감: 전체 종을 속성별로. 잡은 것은 그림과 마릿수, 본 것은 그림자, 못 본 것은 ??? */
export default function Dex({ onClose }: { onClose: () => void }) {
  const owned = useGame((s) => s.owned);
  const seen = useGame((s) => s.seen);
  const count = (id: string) => owned.filter((o) => o.id === id).length;
  const caughtKinds = useGame((s) => kindsCount(s));
  const [tab, setTab] = useState<'team' | 'dex'>('team');
  const bestLv = (id: string) => Math.max(0, ...owned.filter((o) => o.id === id).map((o) => o.lv ?? 1));

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-white/97">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-4 border-slate-800 px-5 py-3">
        <div>
          <h2 className="font-game text-3xl text-slate-900">도감</h2>
          <p className="text-sm text-slate-600">
            모은 종류 {caughtKinds}/{MONSTERS.length} · 보유 몬스터 {owned.length}마리 · 아레나 대전 {caughtKinds >= ARENA_MIN_KINDS ? '가능' : `까지 ${ARENA_MIN_KINDS - caughtKinds}종류 더`}
          </p>
        </div>
        <div className="flex gap-2">
          {(['team', 'dex'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={`min-h-12 rounded-2xl px-5 font-game text-xl ${tab === t ? 'bg-orange-500 text-white' : 'border-2 border-slate-300 text-slate-700'}`}
            >
              {t === 'team' ? '팀 편성' : '도감'}
            </button>
          ))}
          <button onClick={onClose} className="min-h-12 rounded-2xl bg-slate-800 px-6 font-game text-xl text-white">
            닫기
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4" style={{ touchAction: 'pan-y' }}>
        {tab === 'team' && <TeamPicker />}
        {tab === 'dex' && ATTRS.map((attr) => (
          <section key={attr} className="mb-4">
            <h3 className="mb-2 flex items-center gap-2 font-game text-xl" style={{ color: ATTR_COLOR[attr] }}>
              <span className="inline-block h-3 w-3 rounded-full" style={{ background: ATTR_COLOR[attr] }} />
              {attr}
            </h3>
            <div className="grid grid-cols-3 gap-3 lg:grid-cols-4">
              {MONSTERS.filter((m) => m.attr === attr).map((m) => {
                const n = count(m.id);
                const isSeen = seen.includes(m.id);
                return (
                  <div key={m.id} className="flex items-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-3">
                    <div className={n ? '' : isSeen ? 'opacity-40 brightness-0' : 'opacity-15 brightness-0'}>
                      <MonsterSprite monster={m} size={64} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">{m.grade}</div>
                      <div className="truncate font-game text-lg text-slate-900">{n || isSeen ? m.name : '???'}</div>
                      <div className="text-xs text-slate-500">{n ? `${n}마리 · 최고 Lv.${bestLv(m.id)} · 체력 ${maxHp(m, bestLv(m.id))}` : isSeen ? '만난 적 있음' : '아직 못 만남'}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
