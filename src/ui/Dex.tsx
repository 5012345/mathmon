import { ATTRS, ATTR_COLOR, ATTR_UNIT, MONSTERS, maxHp, type Monster } from '../data/monsters';
import { useState } from 'react';
import { ARENA_MIN_KINDS, SEA_MONSTER_IDS, kindsCount, useGame } from '../game/store';
import { ISLANDS } from '../game/map';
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
  // 잡은 몬스터를 누르면 아래에 설명 카드가 뜬다 (다시 누르거나 닫기로 숨김)
  const [info, setInfo] = useState<Monster | null>(null);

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
              onClick={() => {
                setTab(t);
                setInfo(null);
              }}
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
                  <button
                    key={m.id}
                    type="button"
                    disabled={!n}
                    aria-pressed={info?.id === m.id}
                    onClick={() => setInfo((cur) => (cur?.id === m.id ? null : m))}
                    className={`flex items-center gap-3 rounded-2xl border-2 bg-white p-3 text-left ${
                      info?.id === m.id ? 'border-orange-500 ring-2 ring-orange-300' : 'border-slate-200'
                    } ${n ? 'active:translate-y-0.5' : 'cursor-default'}`}
                  >
                    <div className={n ? '' : isSeen ? 'opacity-40 brightness-0' : 'opacity-15 brightness-0'}>
                      <MonsterSprite monster={m} size={64} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">{m.grade}</div>
                      <div className="truncate font-game text-lg text-slate-900">{n || isSeen ? m.name : '???'}</div>
                      <div className="text-xs text-slate-500">{n ? `${n}마리 · 최고 Lv.${bestLv(m.id)} · 체력 ${maxHp(m, bestLv(m.id))}` : isSeen ? '만난 적 있음' : '아직 못 만남'}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
        {tab === 'dex' && <p className="pb-2 text-center text-sm text-slate-500">잡은 몬스터를 누르면 아래에 설명이 나와요.</p>}
      </div>
      {tab === 'dex' && info && <MonsterInfo m={info} n={count(info.id)} lv={bestLv(info.id)} onClose={() => setInfo(null)} />}
    </div>
  );
}

/** 사는 곳: 바다 전용이면 바다 다리, 아니면 그 속성이 나오는 섬 */
function habitat(m: Monster): string {
  if (SEA_MONSTER_IDS.includes(m.id)) return '바다 다리 (바다 전용)';
  return ISLANDS.filter((i) => i.attrs.includes(m.attr)).map((i) => i.name).join(', ') || '알 수 없음';
}

function MonsterInfo({ m, n, lv, onClose }: { m: Monster; n: number; lv: number; onClose: () => void }) {
  const stat = (label: string, v: number) => (
    <div className="flex items-center gap-2">
      <span className="w-12 shrink-0 text-sm text-slate-500">{label}</span>
      <div className="h-2.5 flex-1 rounded-full bg-slate-200">
        <div className="h-2.5 rounded-full" style={{ width: `${Math.min(100, (v / 60) * 100)}%`, background: ATTR_COLOR[m.attr] }} />
      </div>
      <span className="w-7 text-right text-sm font-bold text-slate-700">{v}</span>
    </div>
  );
  return (
    <div className="border-t-4 border-slate-800 bg-amber-50 px-5 py-4" role="region" aria-label={`${m.name} 설명`}>
      <div className="mx-auto flex max-w-4xl flex-wrap items-start gap-4">
        <MonsterSprite monster={m} size={96} />
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-game text-2xl text-slate-900">{m.name}</span>
            <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: ATTR_COLOR[m.attr] }}>
              {m.attr}
            </span>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs font-bold text-white">{m.grade}</span>
          </div>
          <p className="mt-1 text-base text-slate-800">{m.design}</p>
          <p className="mt-1 text-sm text-slate-600">
            사는 곳: {habitat(m)} · 출제 단원: {ATTR_UNIT[m.attr]} · 보유 {n}마리 (최고 Lv.{lv}, 체력 {maxHp(m, lv)})
          </p>
        </div>
        <div className="grid w-full max-w-xs gap-1">
          {stat('공격', m.stats.atk)}
          {stat('방어', m.stats.def)}
          {stat('속도', m.stats.spd)}
          <p className="mt-1 text-xs leading-snug text-slate-500">
            공격: 주는 데미지 · 방어: 30보다 10 높을 때마다 받는 데미지 10% 감소 · 속도: 상대보다 빠르면 1 차이마다 데미지 2% 증가(최대 40%)
          </p>
        </div>
        <button onClick={onClose} className="min-h-11 rounded-2xl border-2 border-slate-400 bg-white px-4 font-bold text-slate-700">
          닫기
        </button>
      </div>
    </div>
  );
}
