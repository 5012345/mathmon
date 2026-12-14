import { PVP_LEVEL_MAX, PVP_LEVEL_STEP } from '../data/monsters';
import { PLAY_CUBES, PLAY_EXP, WIN_CUBES, WIN_EXP } from './PvpBattle';
import { TEAM_SIZE } from './resolve';

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** 아레나에 들어올 때 뜨는 대전 규칙 팝업 */
export default function ArenaRules({ onClose }: { onClose: () => void }) {
  const rules: [string, string][] = [
    ['팀', `서로 다른 종류의 몬스터 ${TEAM_SIZE}마리로 팀을 만들어요. 상대 몬스터 ${TEAM_SIZE}마리를 모두 쓰러뜨리면 이겨요.`],
    ['동시에 풀기', '매 라운드 두 사람이 동시에 문제를 풀어요. 상대 몬스터 속성의 문제가 나와요.'],
    ['데미지', '맞히면 100%, 바로 앞 라운드에 이어 연속으로 맞히면 120%. 틀리거나 시간이 지나면 50%만 들어가요. 몬스터 변경은 연속 기록을 끊지 않아요.'],
    ['몬스터 바꾸기', '문제 대신 몬스터를 바꿀 수 있어요. 그 라운드는 공격하지 않고, 상대 공격은 새 몬스터가 받아요.'],
    [
      '레벨',
      `대전에서는 모든 몬스터를 Lv.1로 맞춰서 싸워요. 팀 평균 레벨이 높은 쪽만 레벨 차 1마다 공격력·체력 +${pct(PVP_LEVEL_STEP)}, 최대 +${pct(PVP_LEVEL_MAX)}를 받아요. 레벨이 높으면 조금 유리하지만, 승부는 문제를 얼마나 빠르고 정확하게 푸느냐로 정해져요.`,
    ],
    ['문제 난이도', '1~2라운드는 쉬운 문제, 3~4라운드는 중간, 5라운드부터 어려운 문제가 나와요.'],
    ['보상', `이기면 수리 큐브 +${WIN_CUBES}·경험치 +${WIN_EXP}, 지거나 비겨도 수리 큐브 +${PLAY_CUBES}·경험치 +${PLAY_EXP} (팀 3마리 모두).`],
  ];
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" aria-label="아레나 대전 규칙">
      <div className="anim-pop flex max-h-full w-full max-w-2xl flex-col rounded-3xl border-4 border-slate-800 bg-amber-50 shadow-[0_8px_0_#1d2430]">
        <h2 className="border-b-2 border-amber-200 px-5 py-3 font-game text-3xl text-red-600">아레나 대전 규칙</h2>
        <ul className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4" style={{ touchAction: 'pan-y' }}>
          {rules.map(([k, v]) => (
            <li key={k} className={`rounded-2xl px-4 py-2 ${k === '레벨' ? 'border-2 border-amber-400 bg-amber-100' : 'bg-white'}`}>
              <div className="font-game text-xl text-slate-900">{k}</div>
              <div className="text-base leading-relaxed text-slate-700">{v}</div>
            </li>
          ))}
        </ul>
        <div className="border-t-2 border-amber-200 p-4">
          <button onClick={onClose} autoFocus className="min-h-14 w-full rounded-2xl bg-red-500 font-game text-2xl text-white">
            알겠어요!
          </button>
        </div>
      </div>
    </div>
  );
}
