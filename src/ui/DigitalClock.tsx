// 전설 몬스터 전투 · PvP 대전용 디지털 타이머 (전투 화면 위쪽 가운데)
// 깜빡임 없이 색만 바꾼다(점멸 규칙: 초당 3회 이하, 끌 수 있어야 함 → 아예 쓰지 않음)

export const TIMED_LIMIT = 60; // 초

export default function DigitalClock({ seconds, label }: { seconds: number; label?: string }) {
  const s = Math.max(0, Math.ceil(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  const tone = s <= 10 ? 'text-red-400' : s <= 20 ? 'text-amber-300' : 'text-emerald-300';
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={`남은 시간 ${s}초`}
      className="flex flex-col items-center rounded-2xl border-4 border-slate-700 bg-slate-950 px-5 py-1.5 shadow-[0_4px_0_#1d2430]"
    >
      {label && <span className="text-[11px] font-bold tracking-widest text-slate-400">{label}</span>}
      <span className={`font-mono text-4xl font-bold tabular-nums tracking-[0.12em] sm:text-5xl ${tone}`} style={{ textShadow: '0 0 10px currentColor' }}>
        {mm}:{ss}
      </span>
    </div>
  );
}
