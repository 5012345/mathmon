import { ATTR_COLOR, ATTR_UNIT, maxHp, monsterById } from '../data/monsters';
import { useState } from 'react';
import { ARENA_MIN_KINDS, STARTER_ID, TUTORIAL_DONE, addMonster, setState, useGame } from '../game/store';
import MonsterSprite from './MonsterSprite';
import { Cube } from './Battle';
import { withRo } from './josa';

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="anim-pop w-full max-w-lg rounded-3xl border-4 border-slate-800 bg-white p-6 text-center shadow-[0_8px_0_#1d2430]">
        {children}
      </div>
    </div>
  );
}

const StepDots = ({ step }: { step: number }) => (
  <div className="mb-3 flex justify-center gap-1.5" aria-label={`튜토리얼 ${step + 1}/6단계`}>
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <span key={i} className={`h-2.5 w-6 rounded-full ${i <= step ? 'bg-orange-400' : 'bg-slate-200'}`} />
    ))}
  </div>
);

/** 첫 수업 튜토리얼 (6단계). 3·4단계(전투)는 전투 화면 안에서 안내한다 */
export default function Tutorial() {
  const step = useGame((s) => s.tutorialStep);
  const mode = useGame((s) => s.mode);
  const playerName = useGame((s) => s.playerName);
  const saveCode = useGame((s) => s.saveCode);
  const starter = monsterById(STARTER_ID)!;

  if (step >= TUTORIAL_DONE || mode !== 'field') return null;

  if (step === 0) {
    return (
      <Panel>
        <StepDots step={0} />
        <h2 className="font-game text-3xl text-slate-900">수학 몬스터 아일랜드에 온 걸 환영해요!</h2>
        <p className="mt-3 text-slate-600">섬에서 쓸 이름이 정해졌어요.</p>
        <div className="my-4 font-game text-5xl text-orange-500">{playerName}</div>
        <p className="text-sm text-slate-500">
          다른 기기에서 이어서 하려면 이어하기 코드 <b className="tracking-widest text-slate-800">{saveCode}</b> 가 필요해요.
          <br />
          설정에서 언제든 다시 볼 수 있어요.
        </p>
        <button
          onClick={() => setState({ tutorialStep: 1 })}
          className="mt-5 min-h-14 w-full rounded-2xl bg-orange-500 font-game text-2xl text-white"
        >
          {withRo(playerName)} 시작하기
        </button>
      </Panel>
    );
  }

  if (step === 1) {
    return (
      <Panel>
        <StepDots step={1} />
        <h2 className="font-game text-3xl text-slate-900">첫 몬스터를 받아요</h2>
        <div className="my-3 flex justify-center">
          <MonsterSprite monster={starter} size={150} className="anim-bob" />
        </div>
        <div className="font-game text-2xl">{starter.name}</div>
        <div className="mt-1 flex items-center justify-center gap-2 text-slate-600">
          <span className="rounded-full px-2 py-0.5 text-sm font-bold text-white" style={{ background: ATTR_COLOR[starter.attr] }}>
            {starter.attr} 속성
          </span>
          <span>체력 {maxHp(starter)} · {starter.grade}</span>
        </div>
        <p className="mt-3 text-slate-600">{starter.design}</p>
        <p className="mt-2 text-sm text-slate-500">
          {starter.attr} 속성 몬스터와 싸우면 {ATTR_UNIT[starter.attr]} 문제가 나와요.
        </p>
        <button
          onClick={() => {
            addMonster(STARTER_ID);
            setState({ tutorialStep: 2 });
          }}
          className="mt-5 min-h-14 w-full rounded-2xl bg-orange-500 font-game text-2xl text-white"
        >
          {starter.name} 받기
        </button>
      </Panel>
    );
  }

  if (step === 2) {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-28 z-10 flex justify-center px-4 sm:top-20">
        <div className="anim-banner max-w-xl rounded-2xl border-[3px] border-slate-800 bg-white px-5 py-3 text-center shadow-[0_4px_0_#1d2430]">
          <StepDots step={2} />
          <div className="font-game text-xl text-slate-900">조이스틱으로 오른쪽 아래 짙은 풀숲까지 걸어가 보세요</div>
          <div className="text-sm text-slate-600">풀숲에서는 야생 몬스터가 나타나요</div>
        </div>
      </div>
    );
  }

  if (step === 5) return <FinalPages />;

  return null;
}

/** 튜토리얼 마지막: 1쪽 섬 안내, 2쪽 아레나 안내 */
function FinalPages() {
  const [page, setPage] = useState(0);
  if (page === 0) {
    return (
      <Panel>
        <StepDots step={5} />
        <div className="mx-auto mb-2 h-16 w-16">
          <Cube />
        </div>
        <h2 className="font-game text-3xl text-slate-900">첫 몬스터를 잡았어요!</h2>
        <ul className="mt-4 space-y-2 text-left text-slate-700">
          <li>· 오른쪽 위 <b>도감</b>에서 잡은 몬스터를 볼 수 있어요.</li>
          <li>· 정답 3개마다 <b>수리 큐브</b>가 1개씩 생겨요. 상대 체력을 0으로 만들고 던지면 <b>95%</b> 확률로 잡혀요.</li>
          <li>· 몬스터는 이길수록 <b>경험치</b>가 쌓여 레벨이 올라요. 레벨이 오르면 능력치도 함께 올라요.</li>
          <li>· 전투에는 <b>서로 다른 종류 3마리</b>를 데려가요. 도감의 <b>팀 편성</b>에서 바꿀 수 있어요.</li>
          <li>· 다리를 건너면 노랑섬(오른쪽)과 회색섬(위쪽)이 있어요. <b>바다 다리</b> 위에서만 나오는 몬스터도 있어요.</li>
          <li>· 오른쪽 위 <b>지도</b>를 누르면 전체 섬과 내 위치가 보여요.</li>
        </ul>
        <button onClick={() => setPage(1)} className="mt-5 min-h-14 w-full rounded-2xl bg-orange-500 font-game text-2xl text-white">
          다음: 아레나 섬 안내
        </button>
      </Panel>
    );
  }
  return (
    <Panel>
      <StepDots step={5} />
      <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full border-4 border-red-500 font-game text-2xl text-red-600">VS</div>
      <h2 className="font-game text-3xl text-slate-900">아레나 섬에서 친구와 대결!</h2>
      <ul className="mt-4 space-y-2 text-left text-slate-700">
        <li>
          · 아레나 섬에는 누구나 들어갈 수 있어요. <b>대전 조건</b>: 도감에 몬스터를 <b>{ARENA_MIN_KINDS}종류 이상</b> 모으고, 선생님이 아레나를 열면 아래 <b>대전 상대 찾기</b> 버튼이 켜져요.
        </li>
        <li>· 위치: 회색섬과 노랑섬 사이 <b>바다 한가운데</b>예요. 다리를 따라가요.</li>
        <li>· 팀 편성의 <b>3마리</b>로 친구와 대전해요. 라운드마다 두 사람이 <b>동시에</b>, 각자 <b>상대 몬스터 속성</b>의 문제를 풀어요.</li>
        <li>
          · <b>맞히면 100%</b>, 앞 라운드에 이어 <b>연속으로 맞히면 120%</b>, 틀리거나 시간이 지나면 50%의 힘으로 공격해요.
        </li>
        <li>· 몬스터를 바꾸면 그 라운드에는 공격하지 못해요. 상성을 잘 생각해서 바꿔요.</li>
        <li>· 이기면 수리 큐브 +3, 팀 경험치 +20. 져도 수리 큐브 +1, 경험치 +8을 받아요.</li>
      </ul>
      <div className="mt-5 flex gap-2">
        <button onClick={() => setPage(0)} className="min-h-14 flex-1 rounded-2xl bg-slate-200 font-game text-xl text-slate-700">
          이전
        </button>
        <button
          onClick={() => setState({ tutorialStep: TUTORIAL_DONE })}
          className="min-h-14 flex-[2] rounded-2xl bg-orange-500 font-game text-2xl text-white"
        >
          탐험 시작
        </button>
      </div>
    </Panel>
  );
}
