import { playSfx } from '../audio/sound';
import { useEffect, useMemo, useRef, useState } from 'react';
import { m, useSpring, useTransform } from 'motion/react';
import {
  ATTR_COLOR,
  ATTR_UNIT,
  GRADE,
  attackDamage,
  catchChance,
  counterDamage,
  expForWin,
  expToNext,
  isWeakAgainst,
  maxHp,
  monsterById,
  typeBonus,
  type Monster,
  type Verdict,
} from '../data/monsters';
import { makeProblem, type Problem } from '../data/problems';
import {
  CUBE_EVERY_CORRECT,
  STARTER_ID,
  addMonster,
  endBattle,
  getState,
  grantExp,
  myParty,
  recordAnswer,
  setState,
  useGame,
} from '../game/store';
import { FIGURE_HINT, FigureBox } from './Figure';
import MathText from './MathText';
import DigitalClock, { TIMED_LIMIT } from './DigitalClock';
import MonsterSprite from './MonsterSprite';
import { josa } from './josa';
import { celebrate } from './celebrate';

type Phase =
  | 'intro'
  | 'menu'
  | 'question'
  | 'feedback'
  | 'enemyTurn'
  | 'throwing'
  | 'caught'
  | 'escaped'
  | 'fled'
  | 'lost';

interface Floater {
  key: number;
  text: string;
  who: 'enemy' | 'me';
  tone: 'good' | 'weak' | 'hit';
}

const TUTORIAL_ENEMY_HP = 40;

/**
 * HP 바: 줄어든 만큼 연한 빨강 '잔상'이 잠깐 남았다가 따라 줄어들어
 * 얼마나 깎였는지 한눈에 보인다. 숫자도 한 칸씩 내려가며 센다.
 */
export function HpBar({ hp, max }: { hp: number; max: number }) {
  const now = Math.max(0, hp);
  const r = Math.min(1, now / max);
  const color = r > 0.5 ? '#22c55e' : r > 0.2 ? '#f59e0b' : '#ef4444';
  const low = r > 0 && r <= 0.2;

  // 잔상: 줄어들 때만 0.45초 늦게 따라온다 (회복·몬스터 교체 때는 바로 맞춘다)
  const [ghost, setGhost] = useState(r);
  useEffect(() => {
    if (r >= ghost) {
      setGhost(r);
      return;
    }
    const id = setTimeout(() => setGhost(r), 450);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r]);

  // 숫자 세기: 스프링으로 부드럽게 내려간다
  const shown = useSpring(now, { stiffness: 140, damping: 24 });
  useEffect(() => {
    shown.set(now);
  }, [now, shown]);
  const shownText = useTransform(shown, (v) => Math.round(v));

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-bold text-slate-500">HP</span>
      <div className="relative h-3 flex-1 overflow-hidden rounded-full border-2 border-slate-800 bg-slate-200">
        <m.div
          className="absolute inset-y-0 left-0 rounded-full bg-red-300"
          initial={false}
          animate={{ width: `${ghost * 100}%` }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
        <m.div
          className="absolute inset-y-0 left-0 rounded-full"
          initial={false}
          animate={{ width: `${r * 100}%`, backgroundColor: color, opacity: low ? [1, 0.55, 1] : 1 }}
          transition={{
            width: { type: 'spring', stiffness: 170, damping: 24 },
            backgroundColor: { duration: 0.3 },
            // HP가 적으면 천천히 깜빡여 위험을 알린다 (1.2초에 한 번 — 점멸 규칙보다 훨씬 느림)
            opacity: low ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 },
          }}
        />
      </div>
      <span className="w-16 text-right text-sm font-bold tabular-nums text-slate-800">
        <m.span>{shownText}</m.span>/{max}
      </span>
    </div>
  );
}

export function InfoCard({ m, hp, max, mine, lv = 1 }: { m: Monster; hp: number; max: number; mine?: boolean; lv?: number }) {
  return (
    <div className="w-64 max-w-[46vw] rounded-2xl border-[3px] border-slate-800 bg-white/95 px-3 py-2 shadow-[0_4px_0_#1d2430]">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate font-game text-xl text-slate-900">
          {m.name} <span className="text-base text-orange-600">Lv.{lv}</span>
        </span>
        <span className="text-xs font-bold text-slate-500">{m.grade}</span>
      </div>
      <div className="mb-1 flex items-center gap-1.5">
        <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: ATTR_COLOR[m.attr] }}>
          {m.attr}
        </span>
        {mine && <span className="text-xs text-slate-500">내 몬스터</span>}
      </div>
      <HpBar hp={hp} max={max} />
    </div>
  );
}

export default function Battle() {
  const enemyId = useGame((s) => s.enemyId);
  const tutorial = useGame((s) => s.tutorialBattle);
  const cubes = useGame((s) => s.cubes);
  const enemy = useMemo(() => monsterById(enemyId ?? STARTER_ID)!, [enemyId]);
  const enemyLv = useGame((s) => s.enemyLevel ?? 1);
  // 내 전투 팀: 최대 3마리, 서로 다른 종류. 전투가 끝나면 체력은 모두 회복된다
  const members = useMemo(() => myParty(), []);
  const team = useMemo(() => (members.length ? members.map((t) => t.monster) : [monsterById(STARTER_ID)!]), [members]);
  const lvs = useMemo(() => (members.length ? members.map((t) => t.lv) : [1]), [members]);
  const maxes = useMemo(() => team.map((m, i) => maxHp(m, lvs[i])), [team, lvs]);

  const enemyMax = tutorial ? TUTORIAL_ENEMY_HP : maxHp(enemy, enemyLv);
  const [enemyHp, setEnemyHp] = useState(enemyMax);
  const [meIdx, setMeIdx] = useState(0);
  const [myHps, setMyHps] = useState(() => [...maxes]);
  const [switching, setSwitching] = useState(false);
  const [levelNote, setLevelNote] = useState('');
  const expGiven = useRef(false);
  const me = team[meIdx];

  /** 이긴 몬스터에게 경험치 (전투당 한 번). 돌려주는 글자는 대화 상자에 덧붙인다 */
  const awardWin = (idx = meIdx): string => {
    if (expGiven.current || !members[idx]) return '';
    expGiven.current = true;
    const gain = expForWin(enemy, enemyLv);
    const r = grantExp(members[idx].owned.uid, gain);
    const note = r.up > 0 ? `${team[idx].name} 경험치 +${gain} · 레벨 업! Lv.${r.lv}` : `${team[idx].name} 경험치 +${gain}`;
    setLevelNote(note);
    if (r.up > 0) celebrate('levelup', 700);
    return note;
  };

  const [phase, setPhase] = useState<Phase>('intro');
  const [message, setMessage] = useState(`야생의 ${josa(enemy.name, '이', '가')} 나타났다!`);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [streak, setStreak] = useState(0);
  const [questions, setQuestions] = useState(0);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [shakeEnemy, setShakeEnemy] = useState(0);
  const [shakeMe, setShakeMe] = useState(0);
  const [cubeAnim, setCubeAnim] = useState<'none' | 'fly' | 'wobble'>('none');
  // '← 이전' 버튼은 전투마다 한 번만 쓸 수 있다
  const [backUsed, setBackUsed] = useState(false);
  const floatKey = useRef(0);
  const enemyDown = enemyHp <= 0;
  // 상성 화살표 비: 등장 문구 뒤, 그리고 몬스터를 바꿀 때마다 한 번씩
  const [rain, setRain] = useState(0);
  const myAdv = typeBonus(me.attr, enemy.attr) > 0;
  const enemyAdv = typeBonus(enemy.attr, me.attr) > 0;
  const rainDir = (mine: boolean): 'up' | 'down' | null => {
    if (myAdv === enemyAdv) return null;
    return mine === myAdv ? 'up' : 'down';
  };
  useEffect(() => {
    if (!rain) return;
    const id = setTimeout(() => setRain(0), RAIN_MS + 400);
    return () => clearTimeout(id);
  }, [rain]);

  const float = (text: string, who: Floater['who'], tone: Floater['tone']) => {
    const key = floatKey.current++;
    setFloaters((f) => [...f, { key, text, who, tone }]);
    setTimeout(() => setFloaters((f) => f.filter((x) => x.key !== key)), 1300);
  };

  // 등장 문구 뒤 메뉴로
  useEffect(() => {
    const id = setTimeout(() => {
      setPhase('menu');
      if (!tutorial) setRain((r) => r + 1);
      setMessage(tutorial ? '튜토리얼: "문제 풀고 공격"을 눌러 첫 문제를 풀어 보세요.' : `${josa(me.name, '은', '는')} 무엇을 할까?`);
    }, 1300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 제한 시간: 전설 몬스터와 싸울 때만 1분. 일반·희귀는 시간 제한 없음
  const timed = !tutorial && enemy.grade === '전설';
  useEffect(() => {
    if (!timed || phase !== 'question' || !problem) return;
    const end = performance.now() + TIMED_LIMIT * 1000;
    const id = setInterval(() => {
      const left = Math.max(0, (end - performance.now()) / 1000);
      setTimeLeft(left);
      if (left <= 0) {
        clearInterval(id);
        answer(-1);
      }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, problem, timed]);

  const backToMenu = (text?: string) => {
    setPhase('menu');
    setMessage(text ?? (enemyDown ? `${josa(enemy.name, '이', '가')} 쓰러졌다! 수리 큐브를 던질 기회!` : `${josa(me.name, '은', '는')} 무엇을 할까?`));
  };

  const startQuestion = () => {
    const level = tutorial ? 1 : GRADE[enemy.grade].difficulty;
    // 이전 버튼으로 돌아왔다가 다시 누르면 방금 문제와 다른 문제를 낸다
    const same = (a: Problem, b: Problem | null) =>
      !!b && a.question === b.question && [...a.choices].sort().join('|') === [...b.choices].sort().join('|');
    let p = makeProblem(enemy.attr, level);
    for (let t = 0; t < 10 && same(p, problem); t++) p = makeProblem(enemy.attr, level);
    setProblem(p);
    setPicked(null);
    setTimeLeft(TIMED_LIMIT);
    setPhase('question');
  };

  const answer = (choice: number) => {
    if (!problem || phase !== 'question') return;
    const correct = choice === problem.answer;
    const verdict: Verdict = correct ? 'correct' : 'wrong';
    const dmg = attackDamage(me, enemy, verdict, lvs[meIdx]);
    const bonus = typeBonus(me.attr, enemy.attr);
    setPicked(choice);
    setPhase('feedback');
    playSfx(correct ? 'hit' : 'weakHit');
    setQuestions((q) => q + 1);
    const nextHp = Math.max(0, enemyHp - dmg);
    setEnemyHp(nextHp);
    setShakeEnemy((n) => n + 1);
    float(`−${dmg}`, 'enemy', correct ? 'good' : 'weak');
    setStreak((s) => (correct ? s + 1 : 0));

    // 기록과 수리 큐브 보상
    const s = getState();
    const correctTotal = s.correctTotal + (correct ? 1 : 0);
    const earned = correct && correctTotal % CUBE_EVERY_CORRECT === 0;
    setState({ correctTotal, answeredTotal: s.answeredTotal + 1, cubes: s.cubes + (earned ? 1 : 0) });
    recordAnswer(enemy.attr, correct);

    const timeout = choice === -1;
    const head = correct
      ? `정답! ${me.name}의 공격이 ${dmg} 데미지를 입혔다 (100%)${bonus ? ' · 상성 유리!' : ''}`
      : `${timeout ? '시간 초과…' : '아쉬워요.'} ${me.name}의 공격이 약해졌다. ${dmg} 데미지 (50%)`;
    setMessage(`${head}${earned ? ' · 수리 큐브 +1' : ''}`);

    setTimeout(
      () => {
        if (nextHp <= 0) {
          const note = awardWin();
          setPhase('menu');
          setMessage(
            tutorial
              ? `튜토리얼: ${josa(enemy.name, '이', '가')} 쓰러졌어요. "수리 큐브 던지기"를 눌러 잡아 보세요!`
              : `${josa(enemy.name, '이', '가')} 쓰러졌다! ${note} · 수리 큐브를 던질 기회!`,
          );
          return;
        }
        enemyTurn();
      },
      correct ? 1500 : 2600,
    );
  };

  const enemyTurn = (after?: string, idx = meIdx) => {
    setPhase('enemyTurn');
    const cur = team[idx];
    const dmg = counterDamage(enemy, cur, enemyLv);
    const hpNow = Math.max(0, myHps[idx] - dmg);
    setMessage(`${after ? `${after} ` : ''}${enemy.name}의 반격! ${josa(cur.name, '이', '가')} ${dmg} 데미지를 받았다.`);
    setMyHps((h) => h.map((v, i) => (i === idx ? hpNow : v)));
    setShakeMe((n) => n + 1);
    playSfx('counter');
    float(`−${dmg}`, 'me', 'hit');
    setTimeout(() => {
      if (hpNow > 0) {
        if (tutorial) {
          const q = questions + 1;
          backToMenu(
            q === 1
              ? '튜토리얼: 이번에는 일부러 틀린 답을 골라, 데미지가 50%로 줄어드는 것을 확인해 보세요.'
              : '튜토리얼: 100%와 50% 데미지 차이를 봤나요? 이제 "수리 큐브 던지기"로 잡아 보세요!',
          );
        } else backToMenu(`${josa(cur.name, '은', '는')} 무엇을 할까?`);
        return;
      }
      const next = myHps.findIndex((v, i) => i !== idx && v > 0);
      if (next >= 0) {
        setMeIdx(next);
        setRain((r) => r + 1);
        backToMenu(`${josa(cur.name, '이', '가')} 지쳤다! ${josa(team[next].name, '이', '가')} 나섰다.`);
      } else {
        setPhase('lost');
        setMessage('내 몬스터가 모두 지쳤다… 섬으로 돌아가 쉬면 다시 힘이 나요.');
      }
    }, 1600);
  };

  const chance = catchChance(enemy, enemyHp, streak, tutorial ? 1 : enemyLv);
  const shownChance = tutorial ? 1 : chance;

  const throwCube = () => {
    if (cubes <= 0) {
      setMessage(`수리 큐브가 없어요. 정답 ${CUBE_EVERY_CORRECT}개마다 1개씩 생겨요.`);
      return;
    }
    setState((s) => ({ cubes: s.cubes - 1 }));
    setPhase('throwing');
    setMessage(`수리 큐브를 던졌다! (포획 확률 ${Math.round(shownChance * 100)}%)`);
    setCubeAnim('fly');
    playSfx('throw');
    const success = tutorial || Math.random() < chance;
    setTimeout(() => setCubeAnim('wobble'), 650);
    setTimeout(() => {
      setCubeAnim('none');
      if (success) {
        playSfx('capture');
        celebrate('capture');
        addMonster(enemy.id, tutorial ? 1 : enemyLv);
        if (tutorial) setState({ tutorialStep: 5 });
        const note = awardWin();
        setPhase('caught');
        setMessage(`${josa(enemy.name, '을', '를')} 잡았다! (Lv.${tutorial ? 1 : enemyLv}) 도감에 등록됐어요.${note ? ` · ${note}` : ''}`);
      } else {
        playSfx('escape');
        setPhase('escaped');
        setMessage(`앗, ${josa(enemy.name, '이', '가')} 수리 큐브에서 빠져나왔다!`);
        setTimeout(() => (enemyDown ? backToMenu() : enemyTurn()), 1400);
      }
    }, 2200);
  };

  const flee = () => {
    setPhase('fled');
    setMessage('무사히 도망쳤다!');
  };

  const finished = phase === 'caught' || phase === 'fled' || phase === 'lost';
  const enemyHidden = phase === 'caught' || (phase === 'throwing' && cubeAnim !== 'fly');
  const tutorialWantsCatch = tutorial && (enemyDown || questions >= 2);
  const tutorialWantsAttack = tutorial && !tutorialWantsCatch;

  return (
    <div className="absolute inset-0 z-20 flex flex-col overflow-hidden bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-100">
      {/* 전투 장면 */}
      <div className="relative min-h-0 flex-1">
        {timed && phase === 'question' && problem && (
          <div className="absolute left-1/2 top-3 z-10 -translate-x-1/2">
            <DigitalClock seconds={timeLeft} label="전설 전투 · 남은 시간" />
          </div>
        )}
        {/* 상대: 오른쪽 위 */}
        <div className="absolute left-4 top-4 sm:left-8 sm:top-6">
          <InfoCard m={enemy} hp={enemyHp} max={enemyMax} lv={tutorial ? 1 : enemyLv} />
        </div>
        <div className="absolute right-[6%] top-[6%] flex flex-col items-center">
          <div className="relative">
            <div key={`e${shakeEnemy}`} className={shakeEnemy ? 'anim-shake' : ''}>
              <div className={enemyHidden ? 'anim-shrink' : 'anim-bob'}>
                <MonsterSprite monster={enemy} size={170} className={enemyDown && !enemyHidden ? 'opacity-60 grayscale' : ''} />
              </div>
            </div>
            {cubeAnim !== 'none' && (
              <div
                className="absolute left-1/2 top-1/2 -ml-7 -mt-7 h-14 w-14"
                style={{ animation: cubeAnim === 'fly' ? 'throwCube 0.65s ease-out both' : 'wobble 0.5s ease-in-out 3' }}
              >
                <Cube />
              </div>
            )}
            {phase === 'caught' && (
              <div className="absolute left-1/2 top-1/2 -ml-7 -mt-7 h-14 w-14 anim-pop">
                <Cube />
              </div>
            )}
            {rain > 0 && rainDir(false) && !enemyHidden && <ArrowRain key={`er${rain}`} dir={rainDir(false)!} />}
            {floaters.filter((f) => f.who === 'enemy').map((f) => (
              <Float key={f.key} f={f} />
            ))}
          </div>
          <div className="-mt-6 h-8 w-56 rounded-[50%] bg-emerald-700/25" />
        </div>

        {/* 나: 왼쪽 아래 */}
        <div className="absolute bottom-[4%] left-[6%] flex flex-col items-center">
          <div className="relative">
            <div key={`m${shakeMe}`} className={shakeMe ? 'anim-shake' : ''}>
              <MonsterSprite monster={me} size={190} flip />
            </div>
            {rain > 0 && rainDir(true) && <ArrowRain key={`mr${rain}`} dir={rainDir(true)!} />}
            {floaters.filter((f) => f.who === 'me').map((f) => (
              <Float key={f.key} f={f} />
            ))}
          </div>
          <div className="-mt-7 h-9 w-64 rounded-[50%] bg-emerald-700/25" />
        </div>
        <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-8">
          <InfoCard m={me} hp={myHps[meIdx]} max={maxes[meIdx]} lv={lvs[meIdx]} mine />
        </div>
      </div>

      {switching && phase === 'menu' && (
        <SwitchPanel
          team={team}
          lvs={lvs}
          hps={myHps}
          maxes={maxes}
          current={meIdx}
          enemy={enemy}
          onCancel={() => setSwitching(false)}
          onPick={(i) => {
            setSwitching(false);
            const prev = me;
            setMeIdx(i);
            setRain((r) => r + 1);
            const text = `${prev.name}, 돌아와! 가라, ${team[i].name}!`;
            if (enemyDown) backToMenu(text);
            else {
              setMessage(text);
              setPhase('enemyTurn');
              setTimeout(() => enemyTurn(text, i), 900);
            }
          }}
        />
      )}

      {/* 대화 상자 */}
      <div className="relative border-t-4 border-slate-800 bg-white px-4 pb-5 pt-4 sm:px-8">
        {phase === 'question' && problem ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div>
              <div className="mb-1 flex items-center gap-2 text-sm text-slate-500">
                <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: ATTR_COLOR[problem.attr] }}>
                  {problem.attr}
                </span>
                {ATTR_UNIT[problem.attr]} · 난이도 {problem.level}
              </div>
              {problem.fig && <div className="mb-1 text-sm font-bold text-sky-700">{FIGURE_HINT}</div>}
              <div className="text-xl text-slate-900 sm:text-2xl">
                <MathText text={problem.question} emphasizeRest />
              </div>
              {problem.fig && <FigureBox fig={problem.fig} />}
              <div className="mt-2 text-sm text-slate-500">
                {timed ? '전설 몬스터: 위쪽 시계가 00:00이 되면 오답으로 처리돼요' : '시간 제한 없음 · 차근차근 풀어 보세요'}
              </div>
            </div>
            <div className="grid grid-cols-2 content-start gap-3">
              {/* 문제 풀기를 실수로 눌렀을 때: 턴을 쓰지 않고 메뉴로 돌아간다 */}
              <button
                onClick={() => {
                  if (backUsed) return;
                  setBackUsed(true);
                  backToMenu(`메뉴로 돌아왔어요. 이번 전투에서는 이전 버튼을 더 쓸 수 없어요. ${josa(me.name, '은', '는')} 무엇을 할까?`);
                }}
                disabled={backUsed}
                className={`col-span-2 min-h-11 justify-self-end rounded-2xl border-2 px-4 text-base font-bold ${
                  backUsed ? 'border-slate-200 bg-slate-100 text-slate-400' : 'border-slate-400 bg-white text-slate-700 active:translate-y-0.5'
                }`}
              >
                {backUsed ? '이전 (이번 전투에서 사용함)' : '← 이전 (전투당 1번)'}
              </button>
              {problem.choices.map((c, i) => (
                <button
                  key={i}
                  onClick={() => answer(i)}
                  className="min-h-16 rounded-2xl border-[3px] border-slate-800 bg-amber-50 px-3 py-2 text-xl text-slate-900 shadow-[0_4px_0_#1d2430] active:translate-y-1 active:shadow-none"
                >
                  <MathText text={c} />
                </button>
              ))}
            </div>
          </div>
        ) : phase === 'feedback' && problem ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div>
              <p className="font-game text-2xl text-slate-900">{message}</p>
              {picked !== problem.answer && <p className="mt-2 text-lg text-slate-600">풀이: <MathText text={problem.explain} /></p>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              {problem.choices.map((c, i) => {
                const isAns = i === problem.answer;
                const isPick = i === picked;
                const cls = isAns ? 'border-emerald-600 bg-emerald-100' : isPick ? 'border-red-500 bg-red-100' : 'border-slate-300 bg-slate-50 opacity-60';
                return (
                  <div key={i} className={`flex min-h-16 items-center justify-center rounded-2xl border-[3px] px-3 py-2 text-xl ${cls}`}>
                    <MathText text={c} />
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
            <p className="min-h-16 flex-1 font-game text-2xl leading-snug text-slate-900">{message}</p>
            {phase === 'menu' && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[720px]">
                <ActionButton
                  label="문제 풀고 공격"
                  sub={enemyDown ? '이미 쓰러졌어요' : `${enemy.attr} 문제`}
                  onClick={startQuestion}
                  disabled={enemyDown || tutorialWantsCatch}
                  primary={!enemyDown}
                />
                <ActionButton
                  label="몬스터 변경"
                  sub={`팀 ${team.length}마리`}
                  onClick={() => setSwitching(true)}
                  disabled={tutorial || team.length < 2}
                />
                <ActionButton
                  label="수리 큐브 던지기"
                  sub={`${cubes}개 · 확률 ${Math.round(shownChance * 100)}%`}
                  onClick={throwCube}
                  disabled={tutorialWantsAttack}
                  primary={enemyDown}
                />
                <ActionButton label="도망가기" sub="섬으로 돌아가요" onClick={flee} disabled={tutorial} />
              </div>
            )}
            {finished && (
              <button
                onClick={endBattle}
                className="min-h-14 rounded-2xl bg-orange-500 px-8 font-game text-2xl text-white shadow-[0_4px_0_#9a3412] active:translate-y-1 active:shadow-none"
              >
                섬으로 돌아가기
              </button>
            )}
          </div>
        )}
        {levelNote && finished && (
          <div className="absolute -top-12 left-4 rounded-full bg-emerald-500 px-4 py-1.5 font-game text-lg text-white shadow">{levelNote}</div>
        )}
        {streak >= 2 && (phase === 'menu' || phase === 'question') && (
          <div className="absolute -top-10 right-4 rounded-full bg-amber-400 px-3 py-1 text-sm font-bold text-amber-950 shadow">
            연속 정답 {streak} {streak >= 3 ? '· 포획 확률 ×1.3' : ''}
          </div>
        )}
      </div>
    </div>
  );
}

function ActionButton({
  label,
  sub,
  onClick,
  disabled,
  primary,
}: {
  label: string;
  sub: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`min-h-16 rounded-2xl border-[3px] border-slate-800 px-3 py-2 text-left shadow-[0_4px_0_#1d2430] active:translate-y-1 active:shadow-none disabled:opacity-40 disabled:shadow-none ${
        primary ? 'bg-orange-400 text-white' : 'bg-white text-slate-900'
      }`}
    >
      <div className="font-game text-xl leading-tight">{label}</div>
      <div className={`text-sm ${primary ? 'text-orange-50' : 'text-slate-500'}`}>{sub}</div>
    </button>
  );
}

const RAIN_MS = 2200;
// 화살표 12개: 가로 자리와 출발 시각을 고정해 두어 매번 같은 모양으로 고르게 퍼진다
const RAIN_DROPS = Array.from({ length: 12 }, (_, i) => ({ x: 6 + ((i * 37) % 88), delay: (i * 173) % 900, size: 26 + ((i * 7) % 3) * 8 }));

/** 상성 화살표 비: 유리하면 초록 ▲가 위로, 불리하면 빨강 ▼가 아래로 */
function ArrowRain({ dir }: { dir: 'up' | 'down' }) {
  const up = dir === 'up';
  return (
    <div className="pointer-events-none absolute -inset-x-6 -inset-y-4 overflow-hidden" aria-label={up ? '상성 유리' : '상성 불리'}>
      {RAIN_DROPS.map((d, i) => (
        <span
          key={i}
          className="absolute font-game"
          style={{
            left: `${d.x}%`,
            [up ? 'bottom' : 'top']: '4%',
            fontSize: d.size,
            color: up ? '#22c55e' : '#ef4444',
            WebkitTextStroke: '2px #1d2430',
            opacity: 0,
            animation: `${up ? 'rainUp' : 'rainDown'} ${RAIN_MS - 900}ms ease-in ${d.delay}ms 1 both`,
          }}
        >
          {up ? '▲' : '▼'}
        </span>
      ))}
    </div>
  );
}

/**
 * 데미지 숫자.
 * - 정답(good): 크게 튀어 올랐다가 살짝 흔들리며 떠오른다 → "맞혔다!"는 손맛
 * - 오답(weak): 작고 회색, 힘없이 아래로 처진다 → 50% 데미지임을 몸으로 느끼게
 * - 반격(hit): 주황색, 보통 크기로 튀어 오른다
 * 연달아 나와도 겹치지 않게 좌우로 조금씩 비켜 선다.
 */
function Float({ f }: { f: Floater }) {
  const color = f.tone === 'good' ? '#ef4444' : f.tone === 'weak' ? '#94a3b8' : '#f97316';
  const drift = ((f.key % 3) - 1) * 22;
  const motionByTone = {
    good: {
      initial: { opacity: 0, y: 14, scale: 0.4, rotate: 0 },
      animate: { opacity: [0, 1, 1, 0], y: [14, -10, -22, -64], scale: [0.4, 1.45, 1.05, 1], rotate: [0, -6, 4, 0] },
      size: 'text-5xl',
    },
    hit: {
      initial: { opacity: 0, y: 10, scale: 0.6, rotate: 0 },
      animate: { opacity: [0, 1, 1, 0], y: [10, -6, -18, -48], scale: [0.6, 1.2, 1, 1], rotate: 0 },
      size: 'text-4xl',
    },
    weak: {
      initial: { opacity: 0, y: -4, scale: 0.9, rotate: 0 },
      animate: { opacity: [0, 1, 0.9, 0], y: [-4, 0, 10, 26], scale: [0.9, 1, 0.92, 0.85], rotate: 0 },
      size: 'text-3xl',
    },
  }[f.tone];
  return (
    <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2" style={{ marginLeft: drift }}>
      <m.div
        className={`whitespace-nowrap font-game ${motionByTone.size}`}
        style={{ color, WebkitTextStroke: '2px #1d2430' }}
        initial={motionByTone.initial}
        animate={motionByTone.animate}
        transition={{ duration: 1.2, times: [0, 0.16, 0.55, 1], ease: 'easeOut' }}
      >
        {f.text}
      </m.div>
    </div>
  );
}

export function Cube() {
  return (
    <svg viewBox="0 0 56 56" className="h-full w-full" aria-hidden>
      <path d="M28 4 L50 16 L50 40 L28 52 L6 40 L6 16 Z" fill="#7c5cff" stroke="#1d2430" strokeWidth="3" strokeLinejoin="round" />
      <path d="M28 4 L50 16 L28 28 L6 16 Z" fill="#a990ff" stroke="#1d2430" strokeWidth="3" strokeLinejoin="round" />
      <path d="M28 28 V52" stroke="#1d2430" strokeWidth="3" />
      <text x="17" y="44" fontSize="13" fontWeight="800" fill="#fff">÷</text>
      <text x="34" y="44" fontSize="13" fontWeight="800" fill="#fff">+</text>
    </svg>
  );
}

/** 몬스터 변경 화면: 상성 유리/불리 표시 */
export function SwitchPanel({
  team,
  lvs,
  hps,
  maxes,
  current,
  enemy,
  onPick,
  onCancel,
}: {
  team: Monster[];
  lvs: number[];
  hps: number[];
  maxes: number[];
  current: number;
  enemy: Monster;
  onPick: (i: number) => void;
  onCancel: () => void;
}) {
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center">
      <div className="anim-pop w-full max-w-2xl rounded-3xl border-4 border-slate-800 bg-white p-4 shadow-[0_8px_0_#1d2430]">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-game text-2xl">몬스터 변경</h2>
            <p className="text-sm text-slate-500">
              상대: {enemy.name} ({enemy.attr}) · 바꾸는 차례에는 공격하지 못해요
            </p>
          </div>
          <button onClick={onCancel} className="min-h-11 rounded-2xl border-2 border-slate-300 px-4 font-bold">
            취소
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {team.map((m, i) => {
            const good = typeBonus(m.attr, enemy.attr) > 0;
            const bad = isWeakAgainst(m.attr, enemy.attr);
            const down = hps[i] <= 0;
            const isCur = i === current;
            return (
              <button
                key={i}
                disabled={down || isCur}
                onClick={() => onPick(i)}
                className={`relative rounded-2xl border-[3px] p-3 text-left disabled:opacity-50 ${good ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white'}`}
              >
                {good && (
                  <span className="absolute -right-2 -top-3 rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-bold text-white shadow">
                    상성 유리 ▲
                  </span>
                )}
                {bad && (
                  <span className="absolute -right-2 -top-3 rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white shadow">
                    상성 불리 ▼
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <MonsterSprite monster={m} size={56} />
                  <div className="min-w-0">
                    <div className="truncate font-game text-lg">{m.name}</div>
                    <div className="text-xs text-slate-500">
                      Lv.{lvs[i]} ·{' '}
                      <span className="rounded-full px-1.5 font-bold text-white" style={{ background: ATTR_COLOR[m.attr] }}>
                        {m.attr}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mt-2">
                  <HpBar hp={hps[i]} max={maxes[i]} />
                </div>
                <div className="mt-1 text-xs font-bold text-slate-500">{isCur ? '지금 싸우는 중' : down ? '지쳐서 쉬는 중' : '이 몬스터로 바꾸기'}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** 다음 레벨까지 경험치 표시용 */
export const expLabel = (lv: number, exp: number) => `Lv.${lv} · 경험치 ${exp}/${expToNext(lv)}`;
