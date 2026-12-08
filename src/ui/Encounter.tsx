import { useEffect } from 'react';
import { setState, useGame } from '../game/store';

const DURATION = 1700; // ms

/** "야생의 몬스터를 발견했다!" 문구 + 화면 점멸(1초에 2.5번) 뒤 전투 화면으로 */
export default function Encounter() {
  const flash = useGame((s) => s.settings.flash);

  useEffect(() => {
    const id = setTimeout(() => setState({ mode: 'battle' }, false), DURATION);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="absolute inset-0 z-30 overflow-hidden" role="alert">
      <div
        className="absolute inset-0 bg-white"
        style={{
          animation: flash ? 'flash3 0.4s ease-in-out 3' : `fadeWhite ${DURATION}ms ease-in forwards`,
          opacity: 0,
        }}
      />
      <div className="absolute inset-x-0 top-1/3 flex justify-center px-4">
        <div className="anim-pop rounded-3xl border-4 border-slate-900 bg-white px-8 py-5 font-game text-3xl text-slate-900 shadow-[0_6px_0_#1d2430] sm:text-4xl">
          야생의 몬스터를 발견했다!
        </div>
      </div>
    </div>
  );
}
