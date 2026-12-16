import { useEffect, useMemo, useRef, useState } from 'react';
import { myParty, setState, useGame } from '../game/store';
import TeamPicker from '../ui/TeamPicker';
import { sessionBackend } from '../net/session';
import type { QueueEntry } from '../net/backend';
import MonsterSprite from '../ui/MonsterSprite';
import { josa } from '../ui/josa';
import { TEAM_SIZE, matchIdFor, resolveMatch, PVP_RULE } from './resolve';
import ArenaRules from './ArenaRules';

/** 아레나 대기실: 몬스터 3마리 고르기 → 대기열 → 짝이 정해지면 대전 시작 */
export default function ArenaLobby() {
  const name = useGame((s) => s.playerName);
  const room = useGame((s) => s.classInfo?.room ?? null);
  const arenaOpen = useGame((s) => s.classInfo?.arenaOpen ?? false);
  const wins = useGame((s) => s.pvpWins ?? 0);
  const played = useGame((s) => s.pvpPlayed ?? 0);
  const be = sessionBackend();

  const party = useGame((s) => s.party);
  const team = useMemo(() => myParty(), [party]); // eslint-disable-line react-hooks/exhaustive-deps
  const [phase, setPhase] = useState<'pick' | 'queue'>('pick');
  const [queue, setQueue] = useState<Record<string, QueueEntry>>({});
  const [partner, setPartner] = useState<string | null>(null);
  const matchRef = useRef<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(true); // 아레나에 들어올 때마다 규칙 팝업

  const close = () => {
    if (be && room) be.queueLeave(room).catch(() => {});
    setState({ mode: 'field' }, false);
  };

  // 대기열 지켜보며 짝 정하기: 들어온 순서대로 1-2번, 3-4번 … 끼리 짝
  useEffect(() => {
    if (phase !== 'queue' || !be || !room) return;
    return be.watchQueue(room, setQueue);
  }, [phase, be, room]);

  const order = useMemo(
    () =>
      Object.entries(queue)
        .filter(([, e]) => typeof e.joinedAt === 'number')
        .sort((a, b) => a[1].joinedAt - b[1].joinedAt || a[0].localeCompare(b[0])),
    [queue],
  );

  useEffect(() => {
    if (phase !== 'queue' || !be || !room) return;
    const i = order.findIndex(([uid]) => uid === be.uid);
    if (i < 0) return;
    const j = i % 2 === 0 ? i + 1 : i - 1;
    const p = order[j];
    if (!p) {
      setPartner(null);
      matchRef.current = null;
      return;
    }
    const mid = matchIdFor(be.uid, p[0], Math.min(order[i][1].joinedAt, p[1].joinedAt));
    if (matchRef.current === mid) return;
    matchRef.current = mid;
    setPartner(p[1].name);
    be.matchSetPlayer(room, mid, { name, team: team.map((t) => ({ id: t.monster.id, lv: t.lv })), rule: PVP_RULE }).catch(() => {});
    let done = false;
    let off: (() => void) | null = null;
    const stop = () => {
      done = true;
      queueMicrotask(() => off?.());
    };
    off = be.watchMatch(room, mid, (doc) => {
      if (done) return;
      if (matchRef.current !== mid) {
        stop();
        return;
      }
      if (resolveMatch(doc).ready) {
        stop();
        be.queueLeave(room).catch(() => {});
        setState({ mode: 'pvp', matchId: mid }, false);
      }
    });
    if (done) off();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, phase]);


  const shell = (children: React.ReactNode) => (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/55 p-4">
      <div className="anim-pop flex max-h-full w-full max-w-3xl flex-col rounded-3xl border-4 border-slate-800 bg-white shadow-[0_8px_0_#1d2430]">
        <div className="flex items-center justify-between gap-3 border-b-2 border-slate-200 px-5 py-3">
          <div>
            <h2 className="font-game text-3xl text-red-600">아레나 섬 · PvP</h2>
            <p className="text-sm text-slate-500">
              전적 {played}전 {wins}승 · 연속으로 맞히면 120%, 오답·시간 초과 50%
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setRulesOpen(true)} className="min-h-12 rounded-2xl border-2 border-slate-300 px-4 font-bold text-slate-700">
              규칙
            </button>
            <button onClick={close} className="min-h-12 rounded-2xl bg-slate-800 px-5 font-game text-xl text-white">
              나가기
            </button>
          </div>
        </div>
        {children}
      </div>
      {rulesOpen && <ArenaRules onClose={() => setRulesOpen(false)} />}
    </div>
  );

  if (!room || !be) {
    return shell(
      <p className="p-6 text-center text-lg text-slate-600">
        대전은 같은 반 친구와 해요. 선생님 화면의 QR로 수업 방에 들어온 뒤 아레나에 와 주세요.
      </p>,
    );
  }
  if (!arenaOpen) {
    return shell(<p className="p-6 text-center text-lg text-slate-600">선생님이 아레나 섬을 열면 대전할 수 있어요.</p>);
  }

  if (phase === 'queue') {
    const waiting = order.length;
    return shell(
      <div className="flex flex-col items-center gap-4 p-8 text-center">
        <div className="flex gap-3">
          {team.map((t) => (
            <MonsterSprite key={t.owned.uid} monster={t.monster} size={90} className="anim-bob" />
          ))}
        </div>
        <div className="font-game text-3xl text-slate-900">{partner ? `${josa(partner, '과', '와')} 짝이 됐어요! 대전 준비 중…` : '대전 상대를 찾는 중…'}</div>
        <div className="text-slate-500">지금 아레나에서 기다리는 친구 {waiting}명</div>
        <button
          onClick={() => {
            be.queueLeave(room).catch(() => {});
            matchRef.current = null;
            setPartner(null);
            setPhase('pick');
          }}
          className="min-h-12 rounded-2xl border-2 border-slate-300 px-6 font-bold text-slate-700"
        >
          취소하고 팀 다시 고르기
        </button>
      </div>,
    );
  }

  return shell(
    <>
      <div className="min-h-0 flex-1 overflow-y-auto p-5" style={{ touchAction: 'pan-y' }}>
        <TeamPicker compact />
      </div>
      <div className="border-t-2 border-slate-200 p-4">
        <button
          disabled={team.length !== TEAM_SIZE}
          onClick={async () => {
            await be.queueJoin(room, name).catch(() => {});
            setPhase('queue');
          }}
          className="min-h-14 w-full rounded-2xl bg-red-500 font-game text-2xl text-white disabled:opacity-40"
        >
          {team.length === TEAM_SIZE ? '이 팀으로 대전 상대 찾기' : `서로 다른 종류 ${TEAM_SIZE - team.length}마리를 더 골라요`}
        </button>
      </div>
    </>,
  );
}
