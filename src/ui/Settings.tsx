import { useState } from 'react';
import { ATTRS, ATTR_COLOR, ATTR_UNIT, type Attr } from '../data/monsters';
import { resetSave, setState, useGame } from '../game/store';

function Toggle({ label, desc, on, onChange }: { label: string; desc: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!on)}
      aria-pressed={on}
      className="flex min-h-14 w-full items-center justify-between gap-4 rounded-2xl border-2 border-slate-200 px-4 py-2 text-left"
    >
      <span>
        <span className="block font-bold text-slate-900">{label}</span>
        <span className="block text-sm text-slate-500">{desc}</span>
      </span>
      <span className={`flex h-8 w-14 flex-none items-center rounded-full p-1 transition ${on ? 'bg-emerald-500' : 'bg-slate-300'}`}>
        <span className={`h-6 w-6 rounded-full bg-white shadow transition ${on ? 'translate-x-6' : ''}`} />
      </span>
    </button>
  );
}

export default function Settings({ onClose }: { onClose: () => void }) {
  const settings = useGame((s) => s.settings);
  const classInfo = useGame((s) => s.classInfo);
  const saveCode = useGame((s) => s.saveCode);
  const playerName = useGame((s) => s.playerName);
  const net = useGame((s) => s.net);
  const [confirmReset, setConfirmReset] = useState(false);
  const set = (patch: Partial<typeof settings>) => setState((s) => ({ settings: { ...s.settings, ...patch } }));
  const toggleAttr = (a: Attr) => {
    const has = settings.attrs.includes(a);
    const next = has ? settings.attrs.filter((x) => x !== a) : [...settings.attrs, a];
    if (next.length === 0) return; // 하나는 남겨 둔다
    set({ attrs: ATTRS.filter((x) => next.includes(x)) });
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="anim-pop flex max-h-full w-full max-w-xl flex-col rounded-3xl border-4 border-slate-800 bg-white shadow-[0_8px_0_#1d2430]">
        <div className="flex items-center justify-between border-b-2 border-slate-200 px-5 py-3">
          <h2 className="font-game text-3xl text-slate-900">설정</h2>
          <button onClick={onClose} className="min-h-12 rounded-2xl bg-slate-800 px-6 font-game text-xl text-white">
            닫기
          </button>
        </div>
        <div className="min-h-0 space-y-3 overflow-y-auto px-5 py-4" style={{ touchAction: 'pan-y' }}>
          <div className="rounded-2xl border-2 border-orange-200 bg-orange-50 px-4 py-3">
            <div className="font-bold text-slate-900">{playerName}의 이어하기 코드</div>
            <div className="my-1 font-game text-4xl tracking-[0.3em] text-orange-600">{saveCode}</div>
            <div className="text-sm text-slate-600">
              {net === 'online'
                ? '다른 태블릿에서 시작 화면의 "이어하기 코드로 불러오기"에 입력하면 기록이 이어져요.'
                : '지금은 서버에 연결되지 않아 이 기기에만 저장돼요.'}
            </div>
          </div>
          <Toggle label="가벼운 모드" desc="해상도를 낮추고 그림자를 꺼서 느린 기기에서 부드럽게" on={settings.lite} onChange={(v) => set({ lite: v })} />
          <Toggle label="배경음" desc="섬·바다 다리·전투·대전마다 다른 음악이 흘러요" on={settings.music} onChange={(v) => set({ music: v })} />
          <Toggle label="효과음" desc="공격, 반격, 수리 큐브 소리" on={settings.sfx} onChange={(v) => set({ sfx: v })} />
          <Toggle label="화면 점멸 효과" desc="야생 몬스터를 만날 때 화면이 깜빡여요 (끄면 부드럽게 바뀜)" on={settings.flash} onChange={(v) => set({ flash: v })} />

          <div className="rounded-2xl border-2 border-slate-200 px-4 py-3">
            <div className="font-bold text-slate-900">야생에서 나오는 속성 (출제 단원)</div>
            <div className="mb-2 text-sm text-slate-500">
              {classInfo ? '수업 중에는 선생님이 정한 속성만 나와요.' : '끈 속성의 몬스터는 나오지 않아요.'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ATTRS.map((a) => {
                const on = (classInfo ? classInfo.attrs : settings.attrs).includes(a);
                return (
                  <button
                    key={a}
                    disabled={!!classInfo}
                    onClick={() => toggleAttr(a)}
                    aria-pressed={on}
                    className={`min-h-12 rounded-xl border-2 px-3 py-1 text-left ${on ? 'text-white' : 'border-slate-200 bg-white text-slate-400'}`}
                    style={on ? { background: ATTR_COLOR[a], borderColor: ATTR_COLOR[a] } : undefined}
                  >
                    <div className="font-bold">{a}</div>
                    <div className="text-xs opacity-90">{ATTR_UNIT[a]}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => {
              setState({ tutorialStep: 2 });
              onClose();
            }}
            className="min-h-12 w-full rounded-2xl border-2 border-slate-300 font-bold text-slate-800"
          >
            튜토리얼 전투 다시 하기
          </button>
          <button
            onClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                return;
              }
              resetSave();
              onClose();
            }}
            className={`min-h-12 w-full rounded-2xl border-2 font-bold ${confirmReset ? 'border-red-600 bg-red-600 text-white' : 'border-red-300 text-red-600'}`}
          >
            {confirmReset ? '한 번 더 누르면 모든 기록이 지워져요' : '이 기기의 기록 지우기'}
          </button>
        </div>
      </div>
    </div>
  );
}
