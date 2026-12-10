import { useEffect, useState } from 'react';
import { playerState } from '../game/Player';
import { ENCOUNTER_TILES, islandAt, placeName, tileAt, type IslandMap } from '../game/map';
import { ARENA_MIN_KINDS, SEA_MONSTER_IDS, TUTORIAL_DONE, kindsCount, setState, useGame } from '../game/store';
import { ATTR_COLOR, MONSTERS, type Attr } from '../data/monsters';
import { Cube } from './Battle';

const NOTICE_MS = 3200;

function Notice() {
  const notice = useGame((s) => s.notice);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!notice) return;
    setVisible(true);
    const id = setTimeout(() => setVisible(false), NOTICE_MS);
    return () => clearTimeout(id);
  }, [notice]);
  if (!notice || !visible) return null;
  const warn = notice.tone === 'warn';
  return (
    <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center px-4" role="status">
      <div
        key={notice.at}
        className={`anim-banner max-w-2xl rounded-2xl border-[3px] border-slate-800 px-5 py-3 text-center font-game text-xl shadow-[0_4px_0_#1d2430] ${
          warn ? 'bg-amber-300 text-amber-950' : 'bg-white text-slate-900'
        }`}
      >
        {notice.text}
      </div>
    </div>
  );
}

const SEA_ATTRS: Attr[] = [...new Set(MONSTERS.filter((m) => SEA_MONSTER_IDS.includes(m.id)).map((m) => m.attr))];

export default function Hud({
  map,
  fpsRef,
  onDex,
  onSettings,
  onTips,
  onMap,
}: {
  map: IslandMap;
  fpsRef: React.RefObject<HTMLSpanElement | null>;
  onDex: () => void;
  onSettings: () => void;
  onTips: () => void;
  onMap: () => void;
}) {
  const [zone, setZone] = useState('');
  const [grassAttrs, setGrassAttrs] = useState<Attr[] | null>(null);
  const [inArena, setInArena] = useState(false);
  const [seaNow, setSeaNow] = useState(false);
  const owned = useGame((s) => s.owned.length);
  const kinds = useGame((s) => kindsCount(s));
  const cubes = useGame((s) => s.cubes);
  const tutorialDone = useGame((s) => s.tutorialStep >= TUTORIAL_DONE);
  const enabled = useGame((s) => (s.classInfo?.attrs?.length ? s.classInfo.attrs : s.settings.attrs));
  const net = useGame((s) => s.net);
  const room = useGame((s) => s.classInfo?.room);
  const name = useGame((s) => s.playerName);

  useEffect(() => {
    const id = setInterval(() => {
      setZone(placeName(map, playerState.x, playerState.z));
      const inGrass = ENCOUNTER_TILES.includes(tileAt(map, playerState.x, playerState.z));
      const isl = inGrass ? islandAt(map, playerState.x, playerState.z) : undefined;
      const atSea = tileAt(map, playerState.x, playerState.z) === 'bridge';
      setGrassAttrs(atSea ? SEA_ATTRS : isl ? isl.attrs : null);
      setSeaNow(atSea);
      setInArena(tileAt(map, playerState.x, playerState.z) === 'arena');
    }, 250);
    return () => clearInterval(id);
  }, [map]);

  const arenaOpen = useGame((s) => !s.classInfo || s.classInfo.arenaOpen);
  const arenaReason =
    kinds < ARENA_MIN_KINDS
      ? `도감에 ${ARENA_MIN_KINDS}종류 이상 모으면 대전할 수 있어요 (지금 ${kinds}종류)`
      : !arenaOpen
        ? '선생님이 아레나를 열면 대전할 수 있어요'
        : '';
  const shownAttrs = grassAttrs ? grassAttrs.filter((a) => enabled.includes(a)) : null;

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <span className="whitespace-nowrap rounded-full bg-white/90 px-4 py-2 font-game text-xl text-emerald-900 shadow">{zone}</span>
          <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/90 px-3 py-2 text-sm font-bold text-slate-700 shadow">
            <span className={`h-2.5 w-2.5 rounded-full ${net === 'online' ? 'bg-emerald-500' : net === 'demo' ? 'bg-sky-500' : net === 'connecting' ? 'bg-amber-400' : 'bg-slate-400'}`} />
            {name}
            {room ? ` · ${room}반` : ''}
          </span>
          {shownAttrs && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-900/85 px-3 py-2 text-sm text-white shadow">
              {seaNow ? '바다 출현:' : '야생 출현:'}
              {shownAttrs.length === 0 && <span className="text-xs">지금은 없음</span>}
              {shownAttrs.map((a) => (
                <span key={a} className="rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: ATTR_COLOR[a] }}>
                  {a}
                </span>
              ))}
            </span>
          )}
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <span ref={fpsRef} className="rounded-full bg-white/90 px-3 py-2 text-sm font-bold tabular-nums shadow">
            – FPS
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-white/90 py-1.5 pl-2 pr-3 text-sm font-bold text-slate-800 shadow" title="수리 큐브">
            <span className="h-6 w-6">
              <Cube />
            </span>
            {cubes}
          </span>
          <button
            onClick={onDex}
            className="min-h-11 rounded-full bg-orange-500 px-4 font-game text-lg text-white shadow active:scale-95"
          >
            도감 · {kinds}종
          </button>
          <button onClick={onMap} className="min-h-11 rounded-full bg-sky-600 px-4 font-game text-lg text-white shadow active:scale-95">
            지도
          </button>
          <button onClick={onSettings} aria-label="설정" className="min-h-11 min-w-11 rounded-full bg-white/90 px-3 text-xl shadow active:scale-95">
            ⚙
          </button>
          <button onClick={onTips} className="min-h-11 rounded-full bg-amber-400 px-4 font-game text-lg text-amber-950 shadow active:scale-95">
            팁
          </button>
        </div>
      </div>

      <Notice />

      {inArena && (
        <div className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-2">
          <button
            onClick={() => arenaReason === '' && setState({ mode: 'arena' }, false)}
            disabled={arenaReason !== ''}
            aria-disabled={arenaReason !== ''}
            className="anim-pop min-h-16 rounded-full border-4 border-slate-900 bg-red-500 px-10 font-game text-3xl text-white shadow-[0_6px_0_#1d2430] active:translate-y-1 active:shadow-none disabled:border-slate-400 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
          >
            대전 상대 찾기
          </button>
          {arenaReason && <div className="rounded-full bg-white/90 px-4 py-1.5 text-sm font-bold text-slate-700 shadow">{arenaReason}</div>}
        </div>
      )}

      {tutorialDone && (
        <div className="pointer-events-none absolute bottom-6 right-6 hidden max-w-xs rounded-2xl sm:block bg-white/85 px-4 py-3 text-sm text-slate-700 shadow">
          <div className="font-bold text-slate-900">풀숲·덤불·들판에서 야생 몬스터를 찾아보세요</div>
          <div>
            아레나 섬 대전: 도감 {ARENA_MIN_KINDS}종류 이상 ({kinds >= ARENA_MIN_KINDS ? '대전 가능' : `${ARENA_MIN_KINDS - kinds}종류 더`}) · 보유 {owned}마리
          </div>
        </div>
      )}
    </>
  );
}
