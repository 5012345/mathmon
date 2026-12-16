import { useEffect, useMemo, useRef, useState } from 'react';
import { playSfx } from '../audio/sound';
import { ATTR_COLOR, ATTR_UNIT, levelFactor, maxHp, type Verdict } from '../data/monsters';
import { makeProblem, type Problem } from '../data/problems';
import { celebrate } from '../ui/celebrate';
import { grantExp, myParty, recordAnswer, setState, useGame } from '../game/store';
import { sessionBackend } from '../net/session';
import type { MatchDoc } from '../net/backend';
import { FIGURE_HINT, FigureBox } from '../ui/Figure';
import MathText from '../ui/MathText';
import DigitalClock, { TIMED_LIMIT } from '../ui/DigitalClock';
import MonsterSprite from '../ui/MonsterSprite';
import { InfoCard, SwitchPanel } from '../ui/Battle';
import { josa } from '../ui/josa';
import { PVP_RULE, resolveMatch, roundLevel, type RoundLog, type Side } from './resolve';

export const WIN_CUBES = 3;
export const PLAY_CUBES = 1;
const WAIT_GRACE = 20; // 내 답을 낸 뒤 상대가 이만큼(초) 더 답이 없으면 기권승을 고를 수 있다

const VERDICT_TEXT: Record<Verdict, string> = { streak: '연속 정답! 120%', correct: '정답 100%', wrong: '오답 50%', switch: '몬스터 변경' };
export const WIN_EXP = 20;
export const PLAY_EXP = 8;

function TeamDots({ side }: { side: Side }) {
  return (
    <div className="mt-1 flex gap-1">
      {side.team.map((_, i) => (
        <span key={i} className={`h-3 w-3 rounded-full border-2 border-slate-800 ${side.hp[i] > 0 ? 'bg-emerald-400' : 'bg-slate-300'}`} />
      ))}
    </div>
  );
}

export default function PvpBattle() {
  const matchId = useGame((s) => s.matchId);
  const room = useGame((s) => s.classInfo?.room ?? null);
  const be = sessionBackend();
  const [doc, setDoc] = useState<MatchDoc | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [problemRound, setProblemRound] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [answered, setAnswered] = useState<{ round: number; correct: boolean; choice: number } | null>(null);
  const [showLog, setShowLog] = useState<RoundLog | null>(null);
  const [waitedFor, setWaitedFor] = useState(0);
  const [switching, setSwitching] = useState(false);
  const [expNote, setExpNote] = useState('');
  const seenLogs = useRef(0);
  const rewarded = useRef(false);

  useEffect(() => {
    if (!be || !room || !matchId) return;
    return be.watchMatch(room, matchId, setDoc);
  }, [be, room, matchId]);

  const st = useMemo(() => resolveMatch(doc), [doc]);
  const myUid = be?.uid ?? '';
  const me = st.sides.find((s) => s.uid === myUid);
  const opp = st.sides.find((s) => s.uid !== myUid);
  // 상대가 옛 화면이면 판정이 서로 달라지므로 시작하지 않는다
  const stale = !!opp && doc?.players?.[opp.uid]?.rule !== PVP_RULE;
  const round = st.round;
  const roundDoc = doc?.rounds?.[`r${round}`] ?? {};
  const bothReady = !!me && !!opp && !!roundDoc[me.uid]?.ready && !!roundDoc[opp.uid]?.ready;
  const iAnswered = me ? roundDoc[me.uid]?.correct !== undefined || roundDoc[me.uid]?.switchTo !== undefined : false;

  // 라운드 결과가 새로 나오면 잠깐 보여 준다
  useEffect(() => {
    if (st.logs.length > seenLogs.current) {
      seenLogs.current = st.logs.length;
      setShowLog(st.logs[st.logs.length - 1]);
    }
  }, [st.logs]);
  useEffect(() => {
    if (!showLog) return;
    const id = setTimeout(() => setShowLog(null), 2600);
    return () => clearTimeout(id);
  }, [showLog]);

  // 다음 라운드 준비 신호
  useEffect(() => {
    if (!be || !room || !matchId || !me || stale || st.finished || showLog) return;
    if (!roundDoc[me.uid]?.ready) be.matchSetRound(room, matchId, round, { ready: true }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, st.finished, showLog, me?.uid, stale]);

  // 둘 다 준비되면 문제를 낸다 (내 문제는 상대 몬스터의 속성)
  useEffect(() => {
    if (!bothReady || st.finished || showLog || !opp || iAnswered || problemRound === round) return;
    const enemy = opp.team[opp.active];
    if (!enemy) return;
    setProblem(makeProblem(enemy.attr, roundLevel(round)));
    setProblemRound(round);
    setStartedAt(performance.now());
    setTimeLeft(TIMED_LIMIT);
    setAnswered(null);
    setWaitedFor(0);
  }, [bothReady, st.finished, showLog, opp, iAnswered, problemRound, round]);

  const switchTo = (i: number) => {
    setSwitching(false);
    if (!be || !room || !matchId || answered?.round === round || iAnswered) return;
    const ms = Math.round(performance.now() - startedAt);
    setAnswered({ round, correct: false, choice: -2 });
    be.matchSetRound(room, matchId, round, { switchTo: i, ms }).catch(() => {});
  };

  const submit = (choice: number) => {
    if (!be || !room || !matchId || !problem || answered?.round === round || iAnswered) return;
    const correct = choice === problem.answer;
    const ms = Math.min(TIMED_LIMIT * 1000, Math.round(performance.now() - startedAt));
    setAnswered({ round, correct, choice });
    recordAnswer(problem.attr, correct);
    setState((s) => ({ correctTotal: s.correctTotal + (correct ? 1 : 0), answeredTotal: s.answeredTotal + 1 }));
    be.matchSetRound(room, matchId, round, { correct, ms }).catch(() => {});
  };

  // 라운드 결과가 뜰 때: 내 공격 소리, 이어서 상대 공격(반격) 소리
  useEffect(() => {
    if (!showLog || !me || !opp) return;
    const mv = showLog.verdict[me.uid];
    const ov = showLog.verdict[opp.uid];
    if (mv && mv !== 'switch') playSfx(mv === 'wrong' ? 'weakHit' : 'hit');
    const id = window.setTimeout(() => ov && ov !== 'switch' && playSfx('counter'), 550);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLog]);

  // 제한 시간
  const questionOn = !!problem && problemRound === round && !iAnswered && answered?.round !== round && !st.finished && !showLog;
  useEffect(() => {
    if (!questionOn || !problem) return;
    const end = startedAt + TIMED_LIMIT * 1000;
    const id = setInterval(() => {
      const left = Math.max(0, (end - performance.now()) / 1000);
      setTimeLeft(left);
      if (left <= 0) {
        clearInterval(id);
        submit(-1);
      }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionOn, problem, startedAt]);

  // 상대 기다리기
  const waiting = iAnswered && !st.finished && !showLog;
  useEffect(() => {
    if (!waiting) return;
    const t0 = performance.now();
    const id = setInterval(() => setWaitedFor((performance.now() - t0) / 1000), 500);
    return () => clearInterval(id);
  }, [waiting, round]);

  // 끝나면 보상과 결과 기록 (한 번만)
  useEffect(() => {
    if (!st.finished || stale || rewarded.current || !me || !opp || !be || !room || !matchId) return;
    rewarded.current = true;
    const won = st.winner === me.uid;
    setState((s) => ({ pvpPlayed: (s.pvpPlayed ?? 0) + 1, pvpWins: (s.pvpWins ?? 0) + (won ? 1 : 0), cubes: s.cubes + (won ? WIN_CUBES : PLAY_CUBES) }));
    // 대전에 나간 팀 모두 경험치
    const gain = won ? WIN_EXP : PLAY_EXP;
    const ups = myParty()
      .map((t) => ({ name: t.monster.name, r: grantExp(t.owned.uid, gain) }))
      .filter((x) => x.r.up > 0)
      .map((x) => `${x.name} Lv.${x.r.lv}`);
    if (won) celebrate('pvpWin');
    if (ups.length) celebrate('levelup', won ? 900 : 0);
    setExpNote(`팀 경험치 +${gain}${ups.length ? ` · 레벨 업! ${ups.join(', ')}` : ''}`);
    const reporter = st.winner ?? st.sides[0].uid;
    if (reporter === me.uid) {
      be.pushResult(room, {
        matchId,
        names: st.sides.map((s) => s.name),
        winner: st.winner ? (st.sides.find((s) => s.uid === st.winner)?.name ?? null) : null,
        rounds: st.logs.length,
        at: Date.now(),
      }).catch(() => {});
      if (!doc?.status || doc.status === 'active') be.matchSetStatus(room, matchId, 'done').catch(() => {});
    }
  }, [st.finished, st.winner, me, opp, be, room, matchId, st.sides, st.logs.length, doc?.status]);

  const leave = () => setState({ mode: 'field', matchId: null }, false);

  if (!be || !room || !matchId || !me || !opp) {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/60 font-game text-3xl text-white">
        대전 준비 중…
      </div>
    );
  }

  if (stale) {
    return (
      <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-slate-900/70 p-6 text-center">
        <p className="max-w-xl rounded-3xl border-4 border-slate-800 bg-white px-6 py-5 font-game text-2xl leading-snug text-slate-900">
          {josa(opp.name, '과', '와')}는 게임 화면의 버전이 달라요. 두 사람 모두 새로고침한 뒤 다시 대전해 주세요.
        </p>
        <button onClick={leave} className="min-h-14 rounded-2xl bg-orange-500 px-8 font-game text-2xl text-white">
          섬으로 돌아가기
        </button>
      </div>
    );
  }

  const myMon = me.team[Math.min(me.active, me.team.length - 1)];
  const oppMon = opp.team[Math.min(opp.active, opp.team.length - 1)];
  const myI = Math.min(me.active, me.team.length - 1);
  const oppI = Math.min(opp.active, opp.team.length - 1);
  const myHp = me.active < me.team.length ? me.hp[me.active] : 0;
  const oppHp = opp.active < opp.team.length ? opp.hp[opp.active] : 0;

  let message = '';
  if (st.finished) {
    message = st.winner === null ? '무승부! 둘 다 마지막 몬스터가 동시에 쓰러졌어요.' : st.winner === me.uid ? `승리! ${opp.name}에게 이겼어요. 수리 큐브 +${WIN_CUBES}` : `${opp.name}의 승리. 잘 싸웠어요! 수리 큐브 +${PLAY_CUBES}`;
    if (st.forfeit) message += ' (기권)';
    if (expNote) message += ` · ${expNote}`;
  } else if (showLog) {
    const mv = showLog.verdict[me.uid];
    const ov = showLog.verdict[opp.uid];
    message = `나: ${VERDICT_TEXT[mv]} → ${showLog.damage[me.uid]} 데미지 · ${opp.name}: ${VERDICT_TEXT[ov]} → ${showLog.damage[opp.uid]} 데미지`;
    if (showLog.knocked.length) {
      const names = showLog.knocked.map((u) => (u === me.uid ? '내 몬스터' : `${opp.name}의 몬스터`)).join(', ');
      message += ` · ${names} 쓰러짐!`;
    }
  } else if (waiting) {
    message = `${answered?.choice === -2 ? '몬스터를 바꿨어요.' : answered?.correct ? '정답!' : '아쉬워요.'} ${josa(opp.name, '이', '가')} 답하기를 기다리는 중…`;
  } else if (!bothReady) {
    message = `${round}라운드 준비 중…`;
  }

  return (
    <div className="absolute inset-0 z-30 flex flex-col overflow-hidden bg-gradient-to-b from-rose-200 via-amber-50 to-orange-100">
      <div className="relative min-h-0 flex-1">
        <div className="absolute left-4 top-4 sm:left-8 sm:top-6">
          <InfoCard m={oppMon} hp={oppHp} max={opp.max[oppI] ?? maxHp(oppMon)} lv={opp.lv[oppI]} />
          <div className="mt-1 rounded-full bg-white/80 px-3 py-0.5 text-base font-bold text-slate-700">{opp.name}</div>
          <LevelBonus side={opp} />
          <TeamDots side={opp} />
        </div>
        <div className="absolute right-[6%] top-[6%] flex flex-col items-center">
          <div key={`o${opp.active}`} className="anim-pop">
            <MonsterSprite monster={oppMon} size={170} className={oppHp <= 0 ? 'opacity-40 grayscale' : 'anim-bob'} />
          </div>
          <div className="-mt-6 h-8 w-56 rounded-[50%] bg-rose-900/20" />
        </div>
        <div className="absolute bottom-[4%] left-[6%] flex flex-col items-center">
          <div key={`m${me.active}`} className="anim-pop">
            <MonsterSprite monster={myMon} size={190} flip className={myHp <= 0 ? 'opacity-40 grayscale' : ''} />
          </div>
          <div className="-mt-7 h-9 w-64 rounded-[50%] bg-rose-900/20" />
        </div>
        <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-8">
          <InfoCard m={myMon} hp={myHp} max={me.max[myI] ?? maxHp(myMon)} lv={me.lv[myI]} mine />
          <LevelBonus side={me} />
          <TeamDots side={me} />
        </div>
        <div className="absolute left-1/2 top-3 flex -translate-x-1/2 flex-col items-center gap-1.5">
          <div className="rounded-full bg-slate-900 px-4 py-1 font-game text-lg text-white">PvP {Math.min(round, 99)}라운드</div>
          {questionOn && problem && <DigitalClock seconds={timeLeft} />}
        </div>
      </div>

      {switching && questionOn && (
        <SwitchPanel
          team={me.team}
          lvs={me.lv}
          hps={me.hp}
          maxes={me.max}
          current={me.active}
          enemy={oppMon}
          onCancel={() => setSwitching(false)}
          onPick={switchTo}
        />
      )}
      <div className="relative border-t-4 border-slate-800 bg-white px-4 pb-5 pt-4 sm:px-8">
        {questionOn && problem ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div>
              <div className="mb-1 flex items-center gap-2 text-sm text-slate-500">
                <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: ATTR_COLOR[problem.attr] }}>
                  {problem.attr}
                </span>
                {ATTR_UNIT[problem.attr]} · 난이도 {problem.level} · {st.streak[me.uid] ? <b className="text-orange-600">🔥 연속 정답 도전! 맞히면 120%</b> : '연속으로 맞히면 120%'}
              </div>
              {problem.fig && <div className="mb-1 text-sm font-bold text-sky-700">{FIGURE_HINT}</div>}
              <div className="text-xl text-slate-900 sm:text-2xl">
                <MathText text={problem.question} emphasizeRest />
              </div>
              {problem.fig && <FigureBox fig={problem.fig} />}
              <div className="mt-2 flex items-center justify-between gap-2 text-sm text-slate-500">
                <span>1분 안에 답하지 못하면 오답</span>
                <button
                  onClick={() => setSwitching(true)}
                  disabled={me.team.filter((_, i) => me.hp[i] > 0).length < 2}
                  className="min-h-11 rounded-xl border-2 border-slate-300 px-3 font-bold text-slate-700 disabled:opacity-40"
                >
                  몬스터 변경 (이번 라운드 공격 없음)
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {problem.choices.map((c, i) => (
                <button
                  key={i}
                  onClick={() => submit(i)}
                  className="min-h-16 rounded-2xl border-[3px] border-slate-800 bg-rose-50 px-3 py-2 text-xl text-slate-900 shadow-[0_4px_0_#1d2430] active:translate-y-1 active:shadow-none"
                >
                  <MathText text={c} />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="min-h-16 flex-1">
              <p className="font-game text-2xl leading-snug text-slate-900">{message}</p>
              {waiting && problem && answered && !answered.correct && (
                <p className="mt-1 text-slate-600">
                  풀이: <MathText text={problem.explain} />
                </p>
              )}
            </div>
            {st.finished ? (
              <button onClick={leave} className="min-h-14 rounded-2xl bg-orange-500 px-8 font-game text-2xl text-white">
                섬으로 돌아가기
              </button>
            ) : waiting && waitedFor > TIMED_LIMIT + WAIT_GRACE ? (
              <button
                onClick={() => be.matchSetStatus(room, matchId, `forfeit:${me.uid}`)}
                className="min-h-14 rounded-2xl bg-slate-800 px-6 font-bold text-white"
              >
                상대가 응답하지 않아요 · 대전 끝내기
              </button>
            ) : (
              <button
                onClick={() => {
                  be.matchSetStatus(room, matchId, `left:${me.uid}`).catch(() => {});
                }}
                className="min-h-12 rounded-2xl border-2 border-slate-300 px-5 text-sm font-bold text-slate-600"
              >
                기권하기
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}


/** 팀 평균 레벨이 높은 쪽에만 보이는 PvP 레벨 보너스 (공격력·체력 +1~2%) */
function LevelBonus({ side }: { side: Side }) {
  const pct = Math.round((levelFactor(side.blv) - 1) * 100);
  if (pct <= 0) return null;
  return <div className="mt-1 w-fit rounded-full bg-amber-400/90 px-3 py-0.5 text-base font-bold text-amber-950">레벨 보너스 +{pct}%</div>;
}
