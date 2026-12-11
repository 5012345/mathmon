import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import World from './game/World';
import Hud from './ui/Hud';
import Joystick from './input/Joystick';
import Encounter from './ui/Encounter';
import Battle from './ui/Battle';
import Tutorial from './ui/Tutorial';
import Dex from './ui/Dex';
import Settings from './ui/Settings';
import MapPopup from './ui/MapPopup';
import { attachKeyboard } from './input/input';
import { buildIsland } from './game/map';
import { validateMonsters } from './data/monsters';
import { getState, setState, useGame } from './game/store';
import { restoreFromCode, startSession } from './net/session';
import ArenaLobby from './pvp/ArenaLobby';
import Tips from './ui/Tips';
import DexShare from './ui/DexShare';
import { EmoteBar, EmoteBubbles } from './ui/Emotes';
import PvpBattle from './pvp/PvpBattle';
import MusicDirector from './audio/MusicDirector';

const TeacherConsole = lazy(() => import('./teacher/TeacherConsole'));
// 주소 예: ?room=ABCD (학생), ?teacher (교사). 미리보기처럼 ?가 전달되지 않는 곳에서는 #room-ABCD, #teacher
const params = new URLSearchParams(window.location.search);
const hash = window.location.hash.slice(1);
const IS_TEACHER = params.has('teacher') || hash === 'teacher' || hash.startsWith('teacher-');
const rawRoom = params.get('room') ?? (hash.startsWith('room-') ? hash.slice(5) : null);
const ROOM = rawRoom?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || null;

export default function App() {
  if (IS_TEACHER) {
    return (
      <Suspense fallback={<div className="flex h-full items-center justify-center font-game text-3xl">교사 콘솔 불러오는 중…</div>}>
        <TeacherConsole />
      </Suspense>
    );
  }
  return <Game />;
}

function RestoreBox() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const net = useGame((s) => s.net);
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="min-h-11 text-sm font-bold text-emerald-900 underline">
        다른 기기에서 하던 기록 불러오기
      </button>
    );
  }
  return (
    <form
      className="flex w-full max-w-sm flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (code.trim().length !== 6) {
          setMsg('이어하기 코드 6자리를 입력하세요.');
          return;
        }
        setMsg('불러오는 중…');
        const r = await restoreFromCode(code);
        setMsg(r === 'ok' ? '기록을 불러왔어요!' : r === 'notfound' ? '그 코드의 기록이 없어요. 다시 확인해 주세요.' : '서버에 연결하지 못했어요.');
      }}
    >
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setMsg('');
          }}
          maxLength={6}
          placeholder="ABC234"
          aria-label="이어하기 코드"
          className="min-h-12 min-w-0 flex-1 rounded-2xl border-2 border-white px-4 text-center font-game text-2xl tracking-[0.3em]"
        />
        <button className="min-h-12 rounded-2xl bg-emerald-700 px-4 font-bold text-white">불러오기</button>
      </div>
      {msg && <p className="text-sm font-bold text-emerald-950">{msg}</p>}
      {net !== 'online' && <p className="text-xs text-emerald-900/80">서버 연결이 없으면 같은 기기의 기록만 불러올 수 있어요.</p>}
    </form>
  );
}

function Game() {
  const map = useMemo(() => buildIsland(), []);
  const [started, setStarted] = useState(false);
  const [panel, setPanel] = useState<'none' | 'dex' | 'settings' | 'map' | 'tips'>('none');
  const lite = useGame((s) => s.settings.lite);
  const mode = useGame((s) => s.mode);
  const playerName = useGame((s) => s.playerName);
  const tutorialStarted = useGame((s) => s.tutorialStep > 0 || s.owned.length > 0);
  const fpsRef = useRef<HTMLSpanElement>(null);

  useEffect(() => attachKeyboard(), []);
  useEffect(() => {
    startSession(ROOM);
    // 튜토리얼 전투 도중 새로고침했다면 풀숲 걷기 단계로 되돌린다
    const t = getState().tutorialStep;
    if (t === 3 || t === 4) setState({ tutorialStep: 2 });
    if (import.meta.env.DEV) {
      const problems = validateMonsters();
      if (problems.length) console.warn('몬스터 데이터 확인 필요:', problems);
    }
  }, []);

  if (!started) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 bg-gradient-to-b from-sky-300 to-emerald-300 p-6 text-center">
        <h1 className="font-game text-5xl text-white drop-shadow-[0_3px_0_rgba(0,0,0,0.25)] sm:text-6xl">수학 몬스터 아일랜드</h1>
        <p className="max-w-md text-lg text-emerald-950">섬을 탐험하며 수학 문제로 몬스터와 겨루고, 수리 큐브로 도감을 채워요.</p>
        <button
          onClick={() => setStarted(true)}
          className="min-h-14 rounded-full bg-orange-500 px-10 font-game text-2xl text-white shadow-lg active:scale-95"
        >
          {tutorialStarted ? '이어서 탐험하기' : '섬으로 출발'}
        </button>
        <p className="text-sm text-emerald-900/80">
          {ROOM ? `수업 방 ${ROOM} · ` : ''}
          {tutorialStarted ? `${playerName}의 기록이 있어요` : '처음 왔다면 섬으로 출발을 눌러요'}
        </p>
        <RestoreBox />
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <MusicDirector map={map} />
      <World map={map} quality={{ lite }} fpsRef={fpsRef} paused={mode === 'battle' || mode === 'pvp'} />
      {mode === 'field' && (
        <>
          <Hud map={map} fpsRef={fpsRef} onDex={() => setPanel('dex')} onSettings={() => setPanel('settings')} onTips={() => setPanel('tips')} onMap={() => setPanel('map')} />
          <Joystick />
          <Tutorial />
        </>
      )}
      {mode === 'encounter' && <Encounter />}
      {mode === 'battle' && <Battle />}
      {mode === 'arena' && <ArenaLobby />}
      {mode === 'pvp' && <PvpBattle />}
      {panel === 'dex' && mode === 'field' && <Dex onClose={() => setPanel('none')} />}
      {panel === 'settings' && mode === 'field' && <Settings onClose={() => setPanel('none')} />}
      {panel === 'tips' && mode === 'field' && <Tips onClose={() => setPanel('none')} />}
      {panel === 'map' && mode === 'field' && <MapPopup map={map} onClose={() => setPanel('none')} />}
      {mode === 'field' && <EmoteBubbles />}
      {mode === 'field' && panel === 'none' && <EmoteBar />}
      {mode === 'field' && <DexShare hideButtons={panel !== 'none'} />}
    </div>
  );
}
