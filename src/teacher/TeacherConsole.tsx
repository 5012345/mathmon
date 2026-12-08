import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { ATTRS, ATTR_COLOR, ATTR_UNIT, type Attr } from '../data/monsters';
import { randomCode } from '../data/names';
import { getBackend, type Backend, type ClassInfoDoc, type MatchDoc, type MatchResult, type StudentSummary } from '../net/backend';
import { resolveMatch } from '../pvp/resolve';
import { ARENA_MIN_KINDS } from '../game/store';

const LAST_ROOM_KEY = 'mmi-teacher-room';

const pct = (c: number, a: number) => (a ? Math.round((c / a) * 100) : null);

const viaHash = !window.location.search && window.location.hash.startsWith('#teacher');

function joinUrl(room: string) {
  const u = new URL(window.location.href);
  if (viaHash) {
    u.hash = `room-${room}`;
  } else {
    u.search = `?room=${room}`;
    u.hash = '';
  }
  return u.toString();
}

function setTeacherUrl(room: string) {
  if (viaHash) window.history.replaceState(null, '', `#teacher-${room}`);
  else window.history.replaceState(null, '', `?teacher&room=${room}`);
}

function weakest(byAttr: StudentSummary['byAttr']): Attr | null {
  let worst: Attr | null = null;
  let worstRate = 2;
  for (const a of ATTRS) {
    const [c, n] = byAttr?.[a] ?? [0, 0];
    if (n < 3) continue; // 3문제 이상 푼 속성만
    const r = c / n;
    if (r < worstRate) {
      worstRate = r;
      worst = a;
    }
  }
  return worst;
}

export default function TeacherConsole() {
  const params = new URLSearchParams(window.location.search);
  const hashRoom = window.location.hash.startsWith('#teacher-') ? window.location.hash.slice(9) : null;
  const [room, setRoom] = useState<string | null>((params.get('room') ?? hashRoom)?.toUpperCase() ?? null);
  const [be, setBe] = useState<Backend | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState<ClassInfoDoc | null>(null);
  const [students, setStudents] = useState<Record<string, StudentSummary>>({});
  const [qr, setQr] = useState('');
  const [matches, setMatches] = useState<Record<string, MatchDoc>>({});
  const [results, setResults] = useState<MatchResult[]>([]);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    getBackend()
      .then(setBe)
      .catch(() => setError('서버에 연결하지 못했어요. 학교망에서 Firebase 주소가 막혀 있는지 확인해 주세요.'));
  }, []);

  // 방 정하기: 주소에 있으면 그 방, 없으면 지난 방 또는 새 방
  useEffect(() => {
    if (!be) return;
    (async () => {
      let r = room;
      if (!r) {
        try {
          r = localStorage.getItem(LAST_ROOM_KEY);
        } catch {
          r = null;
        }
      }
      const existing = r ? await be.getClassInfo(r).catch(() => null) : null;
      if (!r || !existing) {
        r = randomCode(4);
        await be.createClass(r, { teacher: be.uid, attrs: ['수'], arenaOpen: false, showOthers: true, createdAt: Date.now(), title: '' });
      }
      try {
        localStorage.setItem(LAST_ROOM_KEY, r);
      } catch {
        /* 무시 */
      }
      setTeacherUrl(r);
      setRoom(r);
    })().catch(() => setError('수업 방을 만들지 못했어요. 보안 규칙을 확인해 주세요.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [be]);

  useEffect(() => {
    if (!be || !room) return;
    const off1 = be.watchClassInfo(room, setInfo);
    const off2 = be.watchStudents(room, setStudents);
    const off3 = be.watchMatches(room, setMatches);
    const off4 = be.watchResults(room, setResults);
    QRCode.toDataURL(joinUrl(room), { width: 520, margin: 1, errorCorrectionLevel: 'M' }).then(setQr).catch(() => setQr(''));
    return () => {
      off1();
      off2();
      off3();
      off4();
    };
  }, [be, room]);

  const list = useMemo(
    () =>
      Object.entries(students)
        .map(([uid, s]) => ({ uid, ...s, live: !!s.online }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ko')),
    [students],
  );

  const classStats = useMemo(() => {
    const byAttr = Object.fromEntries(ATTRS.map((a) => [a, [0, 0]])) as Record<Attr, [number, number]>;
    let c = 0;
    let n = 0;
    for (const s of list) {
      c += s.correct ?? 0;
      n += s.answered ?? 0;
      for (const a of ATTRS) {
        const [x, y] = s.byAttr?.[a] ?? [0, 0];
        byAttr[a][0] += x;
        byAttr[a][1] += y;
      }
    }
    return { byAttr, rate: pct(c, n), answered: n };
  }, [list]);

  const toggleAttr = (a: Attr) => {
    if (!be || !room || !info) return;
    const has = info.attrs.includes(a);
    const next = has ? info.attrs.filter((x) => x !== a) : [...info.attrs, a];
    if (!next.length) return;
    be.updateClass(room, { attrs: ATTRS.filter((x) => next.includes(x)) });
  };

  const newClass = async () => {
    if (!be) return;
    const r = randomCode(4);
    await be.createClass(r, { teacher: be.uid, attrs: info?.attrs ?? ['수'], arenaOpen: false, showOthers: info?.showOthers !== false, createdAt: Date.now(), title: '' });
    try {
      localStorage.setItem(LAST_ROOM_KEY, r);
    } catch {
      /* 무시 */
    }
    setTeacherUrl(r);
    setStudents({});
    setRoom(r);
  };

  const report = () => {
    const lines = [
      `수학 몬스터 아일랜드 수업 기록 (${new Date().toLocaleString('ko-KR')}, 방 ${room})`,
      `참여 ${list.length}명 · 튜토리얼 완료 ${list.filter((s) => s.tutorialDone).length}명 · 반 정답률 ${classStats.rate ?? '–'}% (${classStats.answered}문제)`,
      '',
      '속성(단원)별 반 정답률',
      ...ATTRS.filter((a) => classStats.byAttr[a][1] > 0).map((a) => {
        const [c, n] = classStats.byAttr[a];
        return `- ${a} (${ATTR_UNIT[a]}): ${pct(c, n)}% (${c}/${n})`;
      }),
      '',
      `PvP 대전 ${results.length}판`,
      ...[...results].sort((a, b) => a.at - b.at).map((r) => `- ${r.names.join(' vs ')}: ${r.winner ? `${r.winner} 승` : '무승부'} (${r.rounds}라운드)`),
      '',
      '학생별 (이름 · 보유 · 정답률 · 약한 속성 · 이어하기 코드)',
      ...list.map((s) => `- ${s.name} · ${s.owned}마리 · ${pct(s.correct, s.answered) ?? '–'}% · ${weakest(s.byAttr) ?? '–'} · ${s.code}`),
    ];
    const text = lines.join('\n');
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied('복사했어요'))
      .catch(() => setCopied('복사가 막혀 있어요. 화면을 사진으로 남겨 주세요.'));
    setTimeout(() => setCopied(''), 4000);
  };

  const worstAttr = useMemo(() => {
    let w: Attr | null = null;
    let wr = 2;
    for (const a of ATTRS) {
      const [c, n] = classStats.byAttr[a];
      if (n >= 5 && c / n < wr) {
        wr = c / n;
        w = a;
      }
    }
    return w;
  }, [classStats]);

  const liveMatches = useMemo(
    () =>
      Object.values(matches)
        .map((m) => resolveMatch(m))
        .filter((st) => st.ready && !st.finished),
    [matches],
  );
  const recent = useMemo(() => [...results].sort((a, b) => b.at - a.at).slice(0, 8), [results]);

  if (error) {
    return <div className="flex h-full items-center justify-center bg-slate-100 p-8 text-center text-xl font-bold text-red-600">{error}</div>;
  }
  if (!be || !room) {
    return <div className="flex h-full items-center justify-center bg-slate-100 font-game text-3xl text-slate-700">수업 방 준비 중…</div>;
  }

  const live = list.filter((s) => s.live).length;

  return (
    <div className="h-full overflow-y-auto bg-slate-100 text-slate-900" style={{ touchAction: 'pan-y' }}>
      <header className="flex flex-wrap items-center justify-between gap-3 bg-emerald-700 px-6 py-3 text-white">
        <div>
          <h1 className="font-game text-3xl">수학 몬스터 아일랜드 · 교사 콘솔</h1>
          <p className="text-sm text-emerald-100">
            {be.kind === 'firebase' ? 'Firebase 연결됨' : '데모 모드: 같은 브라우저의 다른 탭에서만 학생 접속이 보여요'}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={report} className="min-h-12 rounded-2xl bg-white px-5 font-bold text-emerald-800">
            수업 끝 리포트 복사
          </button>
          <button onClick={newClass} className="min-h-12 rounded-2xl border-2 border-white/70 px-5 font-bold">
            새 수업 방
          </button>
        </div>
      </header>
      {copied && <div className="bg-amber-200 px-6 py-2 text-center font-bold">{copied}</div>}

      <main className="grid gap-5 p-5 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        {/* 왼쪽: 접속 안내와 수업 설정 */}
        <section className="space-y-5">
          <div className="rounded-3xl bg-white p-5 text-center shadow">
            {qr ? <img src={qr} alt="수업 방 QR 코드" className="mx-auto w-full max-w-[340px]" /> : <div className="h-64" />}
            <div className="mt-2 font-game text-6xl tracking-[0.25em] text-emerald-700">{room}</div>
            <div className="mt-1 break-all text-sm text-slate-500">{joinUrl(room)}</div>
          </div>

          <div className="rounded-3xl bg-white p-5 shadow">
            <h2 className="font-game text-2xl">야생 출현 속성 (출제 단원)</h2>
            <p className="mb-3 text-sm text-slate-500">켠 속성의 몬스터만 나와요. 학생 화면에 바로 반영돼요.</p>
            <div className="grid grid-cols-2 gap-2">
              {ATTRS.map((a) => {
                const on = info?.attrs?.includes(a) ?? false;
                return (
                  <button
                    key={a}
                    onClick={() => toggleAttr(a)}
                    aria-pressed={on}
                    className={`min-h-14 rounded-2xl border-2 px-3 text-left ${on ? 'text-white' : 'border-slate-200 bg-white text-slate-400'}`}
                    style={on ? { background: ATTR_COLOR[a], borderColor: ATTR_COLOR[a] } : undefined}
                  >
                    <div className="font-bold">{a}</div>
                    <div className="text-xs opacity-90">{ATTR_UNIT[a]}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-3xl bg-white p-5 shadow">
            <div>
              <h2 className="font-game text-2xl">아레나 섬 (PvP)</h2>
              <p className="text-sm text-slate-500">열면 도감에 {ARENA_MIN_KINDS}종류 이상 모은 학생만 들어갈 수 있어요.</p>
            </div>
            <button
              onClick={() => be.updateClass(room, { arenaOpen: !info?.arenaOpen })}
              className={`min-h-14 min-w-28 rounded-2xl px-5 font-game text-xl text-white ${info?.arenaOpen ? 'bg-red-500' : 'bg-slate-400'}`}
            >
              {info?.arenaOpen ? '열림' : '닫힘'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-3xl bg-white p-5 shadow">
            <div>
              <h2 className="font-game text-2xl">친구 위치 보이기</h2>
              <p className="text-sm text-slate-500">섬에서 같은 반 친구들이 실시간으로 보여요. 학교망이 느리면 꺼 주세요.</p>
            </div>
            <button
              onClick={() => be.updateClass(room, { showOthers: info?.showOthers === false })}
              className={`min-h-14 min-w-28 rounded-2xl px-5 font-game text-xl text-white ${info?.showOthers === false ? 'bg-slate-400' : 'bg-sky-600'}`}
            >
              {info?.showOthers === false ? '꺼짐' : '켜짐'}
            </button>
          </div>

          <div className="rounded-3xl bg-white p-5 shadow">
            <h2 className="font-game text-2xl">대전 현황</h2>
            <p className="mb-2 text-sm text-slate-500">진행 중 {liveMatches.length}판 · 끝난 대전 {results.length}판</p>
            {liveMatches.length > 0 && (
              <ul className="mb-3 space-y-1">
                {liveMatches.map((m) => (
                  <li key={m.sides.map((x) => x.uid).join()} className="flex justify-between rounded-xl bg-rose-50 px-3 py-2 text-sm">
                    <span className="font-bold">
                      {m.sides[0].name} vs {m.sides[1].name}
                    </span>
                    <span className="text-slate-500">
                      {m.round}라운드 · 남은 몬스터 {m.sides[0].team.length - m.sides[0].active}:{m.sides[1].team.length - m.sides[1].active}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {recent.length > 0 && (
              <ul className="space-y-1 text-sm">
                {recent.map((r) => (
                  <li key={r.matchId + r.at} className="flex justify-between border-b border-slate-100 py-1">
                    <span>{r.names.join(' vs ')}</span>
                    <span className="font-bold text-slate-700">{r.winner ? `${r.winner} 승` : '무승부'} · {r.rounds}라운드</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 오른쪽: 현황 */}
        <section className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              [`${live} / ${list.length}`, '지금 접속'],
              [`${list.filter((s) => s.tutorialDone).length}명`, '튜토리얼 완료'],
              [classStats.rate === null ? '–' : `${classStats.rate}%`, `반 정답률 (${classStats.answered}문제)`],
              [`${list.filter((s) => (s.kinds ?? 0) >= ARENA_MIN_KINDS).length}명`, `아레나 대전 가능 (${ARENA_MIN_KINDS}종류 이상)`],
            ].map(([v, l]) => (
              <div key={l} className="rounded-3xl bg-white px-5 py-4 shadow">
                <div className="font-game text-4xl tabular-nums">{v}</div>
                <div className="text-sm text-slate-500">{l}</div>
              </div>
            ))}
          </div>

          <div className="rounded-3xl bg-white p-5 shadow">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-game text-2xl">속성(단원)별 반 정답률</h2>
              {worstAttr && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-900">
                  다시 다룰 단원: {worstAttr} ({ATTR_UNIT[worstAttr]})
                </span>
              )}
            </div>
            <div className="space-y-2">
              {ATTRS.map((a) => {
                const [c, n] = classStats.byAttr[a];
                const r = pct(c, n);
                return (
                  <div key={a} className="grid grid-cols-[110px_minmax(0,1fr)_120px] items-center gap-3">
                    <span className="font-bold" style={{ color: ATTR_COLOR[a] }}>
                      {a}
                    </span>
                    <div className="h-5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full" style={{ width: `${r ?? 0}%`, background: ATTR_COLOR[a] }} />
                    </div>
                    <span className="text-right tabular-nums text-slate-600">{r === null ? '–' : `${r}% (${c}/${n})`}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl bg-white p-5 shadow">
            <h2 className="mb-3 font-game text-2xl">학생 현황</h2>
            {list.length === 0 ? (
              <p className="text-slate-500">학생이 QR을 찍고 들어오면 여기에 나타나요.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {list.map((s) => {
                  const w = weakest(s.byAttr);
                  const r = pct(s.correct, s.answered);
                  return (
                    <div key={s.uid} className="rounded-2xl border-2 border-slate-100 p-3">
                      <div className="flex items-center gap-2">
                        <span className={`h-3 w-3 rounded-full ${s.live ? 'bg-emerald-500' : 'bg-slate-300'}`} title={s.live ? '접속 중' : '끊김'} />
                        <span className="font-game text-xl">{s.name}</span>
                        {!s.tutorialDone && <span className="rounded-full bg-sky-100 px-2 text-xs font-bold text-sky-800">튜토리얼 중</span>}
                        <span className="ml-auto text-xs tracking-widest text-slate-400">{s.code}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-4 text-sm text-slate-600">
                        <span>몬스터 {s.owned}마리 ({s.kinds}종)</span>
                        <span>정답률 {r === null ? '–' : `${r}%`}</span>
                        {(s.pvpPlayed ?? 0) > 0 && <span>대전 {s.pvpPlayed}전 {s.pvpWins ?? 0}승</span>}
                        {w && <span className="font-bold text-amber-700">약한 속성: {w}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
