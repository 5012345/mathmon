import { ATTR_COLOR, expToNext, maxHp, monsterById } from '../data/monsters';
import { TEAM_SIZE, fixParty, setParty, useGame } from '../game/store';
import MonsterSprite from './MonsterSprite';

/** 전투 팀 편성: 서로 다른 종류 3마리. 고른 순서대로 먼저 나간다 */
export default function TeamPicker({ compact = false }: { compact?: boolean }) {
  const owned = useGame((s) => s.owned);
  const partyRaw = useGame((s) => s.party);
  const party = fixParty(partyRaw ?? [], owned);
  const kindsInParty = new Set(party.map((u) => owned.find((o) => o.uid === u)?.id));

  const toggle = (uid: string, id: string) => {
    if (party.includes(uid)) {
      setParty(party.filter((u) => u !== uid));
      return;
    }
    // 같은 종류가 이미 팀에 있으면 그 자리를 이 몬스터로 바꾼다
    const same = party.find((u) => owned.find((o) => o.uid === u)?.id === id);
    if (same) {
      setParty(party.map((u) => (u === same ? uid : u)));
      return;
    }
    if (party.length >= TEAM_SIZE) return;
    setParty([...party, uid]);
  };

  const sorted = [...owned].sort((a, b) => (b.lv ?? 1) - (a.lv ?? 1) || a.caughtAt - b.caughtAt);

  return (
    <div>
      <div className="mb-2 text-sm font-bold text-slate-700">
        전투 팀 {party.length}/{TEAM_SIZE} · 서로 다른 종류만 · 번호 순서대로 먼저 나가요
      </div>
      <div className={`grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'}`}>
        {sorted.map((o) => {
          const m = monsterById(o.id);
          if (!m) return null;
          const idx = party.indexOf(o.uid);
          const lv = o.lv ?? 1;
          const blockedKind = idx < 0 && kindsInParty.has(o.id);
          return (
            <button
              key={o.uid}
              onClick={() => toggle(o.uid, o.id)}
              aria-pressed={idx >= 0}
              className={`relative flex items-center gap-2 rounded-2xl border-[3px] p-2 text-left ${
                idx >= 0 ? 'border-orange-500 bg-orange-50' : blockedKind ? 'border-slate-200 bg-slate-50 opacity-60' : 'border-slate-200 bg-white'
              }`}
            >
              {idx >= 0 && (
                <span className="absolute -left-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 font-bold text-white">{idx + 1}</span>
              )}
              <MonsterSprite monster={m} size={52} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-game text-lg leading-tight">
                  {m.name} <span className="text-sm text-orange-600">Lv.{lv}</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-slate-500">
                  <span className="rounded-full px-1.5 font-bold text-white" style={{ background: ATTR_COLOR[m.attr] }}>
                    {m.attr}
                  </span>
                  체력 {maxHp(m, lv)}
                </span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <span className="block h-full rounded-full bg-sky-500" style={{ width: `${Math.min(100, ((o.exp ?? 0) / expToNext(lv)) * 100)}%` }} />
                </span>
                {blockedKind && <span className="text-[11px] text-slate-500">누르면 같은 종류와 교체</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
