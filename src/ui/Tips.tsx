import { useState } from 'react';
import {
  ATTRS,
  ATTR_COLOR,
  ATTR_UNIT,
  DEF_BASE,
  GRADE,
  MAX_LEVEL,
  PVP_LEVEL_MAX,
  PVP_LEVEL_STEP,
  STRONG_AGAINST,
  TYPE_BONUS,
  VERDICT_RATE,
  expForWin,
  expToNext,
  monsterById,
  type Attr,
  type Grade,
} from '../data/monsters';
import { ARENA_MIN_KINDS, CUBE_EVERY_CORRECT, SEA_MONSTER_IDS, START_CUBES, TEAM_SIZE } from '../game/store';
import { ISLANDS } from '../game/map';
import { PLAY_CUBES, PLAY_EXP, WIN_CUBES, WIN_EXP } from '../pvp/PvpBattle';
import { TIMED_LIMIT } from './DigitalClock';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const GRADES: Grade[] = ['일반', '희귀', '전설'];
const GRADE_STYLE: Record<Grade, string> = {
  일반: 'bg-slate-100 text-slate-800',
  희귀: 'bg-sky-100 text-sky-900',
  전설: 'bg-amber-100 text-amber-900',
};

function Chip({ a }: { a: Attr }) {
  return (
    <span className="inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-base font-bold text-white" style={{ background: ATTR_COLOR[a] }}>
      {a}
    </span>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border-2 border-slate-200 bg-white px-4 py-3">
      <h3 className="mb-1 font-game text-xl text-slate-900">{title}</h3>
      <div className="space-y-1 text-base leading-relaxed text-slate-700">{children}</div>
    </section>
  );
}

/** 상성표: 공격하는 속성(행)이 강한 상대와 약한 상대 */
function TypeTab() {
  const weakTo = (a: Attr) => ATTRS.filter((x) => STRONG_AGAINST[x].includes(a));
  return (
    <div className="space-y-3">
      <p className="text-base text-slate-700">
        내 몬스터가 <b>강한 상대</b>를 공격하면 데미지 +{TYPE_BONUS}. 반대로 <b>약한 상대</b>를 만나면 상대의 공격이 +{TYPE_BONUS} 세져요.
      </p>
      <div className="overflow-hidden rounded-2xl border-2 border-slate-200">
        <table className="w-full text-left text-base">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="px-3 py-2">내 속성 (단원)</th>
              <th className="px-3 py-2">강한 상대 ▲</th>
              <th className="px-3 py-2">약한 상대 ▼</th>
            </tr>
          </thead>
          <tbody>
            {ATTRS.map((a) => (
              <tr key={a} className="border-t border-slate-200 bg-white">
                <td className="px-3 py-2">
                  <Chip a={a} /> <span className="text-sm text-slate-500">{ATTR_UNIT[a]}</span>
                </td>
                <td className="px-3 py-2">
                  <span className="flex flex-wrap gap-1">{STRONG_AGAINST[a].map((x) => <Chip key={x} a={x} />)}</span>
                </td>
                <td className="px-3 py-2">
                  <span className="flex flex-wrap gap-1">{weakTo(a).map((x) => <Chip key={x} a={x} />)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-base text-slate-600">
        외우는 법: 수 → 일차식 → 방정식·부등식 → 함수 → 삼각형 → 사각형 → 확률 → 다시 수. 배우는 순서대로 뒤 단원이 바로 앞 단원을 이기고, 마지막 확률은 수에게 져요.
      </p>
    </div>
  );
}

function GradeTab() {
  const rows: [string, (g: Grade) => string][] = [
    ['능력치 합계', (g) => `${GRADE[g].statTotal}`],
    ['공격 추가 데미지', (g) => (GRADE[g].bonus ? `+${GRADE[g].bonus}` : '없음')],
    ['나올 확률', (g) => pct(GRADE[g].appearRate)],
    ['기본 포획률', (g) => pct(GRADE[g].catchRate)],
    ['문제', (g) => (g === '일반' ? '기본 문제' : g === '희귀' ? '조금 어려운 문제' : '가장 어려운 문제')],
    ['제한 시간', (g) => (g === '전설' ? `문제마다 ${TIMED_LIMIT}초` : '없음')],
    ['이기면 경험치', (g) => `+${expForWin({ grade: g } as never, 1)}`],
  ];
  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border-2 border-slate-200">
        <table className="w-full text-left text-base">
          <thead>
            <tr>
              <th className="bg-slate-100 px-3 py-2" />
              {GRADES.map((g) => (
                <th key={g} className={`px-3 py-2 font-game text-lg ${GRADE_STYLE[g]}`}>
                  {g}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([k, f]) => (
              <tr key={k} className="border-t border-slate-200 bg-white">
                <td className="whitespace-nowrap bg-slate-50 px-3 py-2 font-bold text-slate-700">{k}</td>
                {GRADES.map((g) => (
                  <td key={g} className="px-3 py-2 text-slate-800">
                    {f(g)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-base text-slate-600">등급이 높을수록 강하고 귀하지만, 문제도 어렵고 잘 안 잡혀요. 체력을 많이 깎은 뒤 수리 큐브를 던지세요.</p>
    </div>
  );
}

function LevelTab() {
  const need = [1, 2, 3, 5, 10].map((lv) => `Lv.${lv}→${lv + 1}: ${expToNext(lv)}`).join(' · ');
  return (
    <div className="space-y-3">
      <Card title="경험치 얻기">
        <p>
          야생 몬스터를 <b>쓰러뜨리거나 잡으면</b>, 그때 싸우던 내 몬스터가 경험치를 받아요. 일반 +{expForWin({ grade: '일반' } as never)}, 희귀 +
          {expForWin({ grade: '희귀' } as never)}, 전설 +{expForWin({ grade: '전설' } as never)}. 상대 레벨이 1 높을 때마다 +2.
        </p>
        <p>
          친구와 대전하면 팀 {TEAM_SIZE}마리 모두 경험치: 이기면 +{WIN_EXP}, 지거나 비겨도 +{PLAY_EXP}.
        </p>
      </Card>
      <Card title="레벨 업">
        <p>필요한 경험치: {need} (레벨마다 10씩 늘어요). 최고 Lv.{MAX_LEVEL}.</p>
        <p>레벨이 1 오를 때마다 체력·공격력이 처음보다 10%씩 세져요 (Lv.10 = 1.9배).</p>
        <p>야생 몬스터는 내 팀 평균 레벨 근처(−1 ~ +1)로 나와요.</p>
      </Card>
      <Card title="대전에서는?">
        <p>
          친구와 대전할 때는 모두 Lv.1로 맞춰요. 팀 평균 레벨이 높은 쪽만 레벨 차 1마다 +{pct(PVP_LEVEL_STEP)}, 최대 +{pct(PVP_LEVEL_MAX)}. 대전은 문제
          실력으로 승부해요!
        </p>
      </Card>
    </div>
  );
}

function BattleTab() {
  return (
    <div className="space-y-3">
      <Card title="공격과 반격">
        <p>
          정답이면 내 공격 {pct(VERDICT_RATE.correct)}, 틀리면 {pct(VERDICT_RATE.wrong)}만 들어가요. 그다음 상대가 반격해요 (상대 공격력의 절반 정도).
        </p>
        <p>데미지 = (공격력 + 상성 +{TYPE_BONUS} + 등급 추가) × 방어 × 속도.</p>
      </Card>
      <Card title="방어와 속도">
        <p>방어: {DEF_BASE}보다 10 높을 때마다 받는 데미지 10% 줄어요 (낮으면 늘어요).</p>
        <p>속도: 상대보다 빠르면 속도 차 1마다 데미지 2% 늘어요 (최대 40%).</p>
        <p>도감에서 몬스터를 누르면 능력치를 볼 수 있어요.</p>
      </Card>
      <Card title="전투 요령">
        <p>팀은 서로 다른 종류 {TEAM_SIZE}마리. 상성이 불리하면 '몬스터 변경'으로 바꾸세요 (바꾸는 동안 상대가 한 번 공격해요).</p>
        <p>잘못 눌렀다면 '← 이전' 버튼으로 메뉴로 돌아갈 수 있어요 (전투당 1번, 다시 풀면 다른 문제).</p>
        <p>전투가 끝나면 내 몬스터 체력은 모두 회복돼요.</p>
      </Card>
    </div>
  );
}

function CatchTab() {
  return (
    <div className="space-y-3">
      <Card title="수리 큐브 모으기">
        <p>처음 {START_CUBES}개로 시작해요. 정답 {CUBE_EVERY_CORRECT}개마다 +1.</p>
        <p>
          친구와 대전하면 이기면 +{WIN_CUBES}, 지거나 비겨도 +{PLAY_CUBES}.
        </p>
      </Card>
      <Card title="잘 잡는 법">
        <p>상대 체력이 적을수록 잘 잡혀요. 체력을 0으로 만들면 등급과 상관없이 95%!</p>
        <p>3문제 연속 정답이면 포획 확률 ×1.3.</p>
        <p>실패하면 몬스터가 큐브에서 빠져나오고 반격해요. 큐브가 적을 땐 체력을 충분히 깎고 던지세요.</p>
      </Card>
    </div>
  );
}

function MapTab() {
  const sea = SEA_MONSTER_IDS.map((id) => monsterById(id)?.name).filter(Boolean).join(', ');
  return (
    <div className="space-y-3">
      {ISLANDS.filter((i) => i.attrs.length).map((i) => (
        <Card key={i.key} title={i.name}>
          <p className="flex flex-wrap items-center gap-1">
            나오는 속성: {i.attrs.map((a) => <Chip key={a} a={a} />)}
          </p>
        </Card>
      ))}
      <Card title="바다 다리">
        <p>섬 사이 다리 위에서만 만나는 바다 몬스터 {SEA_MONSTER_IDS.length}종: {sea}.</p>
      </Card>
      <Card title="아레나 섬">
        <p>도감에 서로 다른 몬스터 {ARENA_MIN_KINDS}종류 이상을 모으고, 선생님이 아레나를 열면 친구와 대전할 수 있어요.</p>
        <p>앞 라운드에 이어 연속으로 맞히면 {pct(VERDICT_RATE.streak)}! 서두르지 말고 정확하게 풀어요.</p>
      </Card>
      <p className="text-base text-slate-600">선생님이 켠 단원의 몬스터만 나와요. 화면 왼쪽 위에서 지금 나오는 속성을 볼 수 있어요.</p>
    </div>
  );
}

const TABS: { key: string; label: string; body: () => React.ReactNode }[] = [
  { key: 'type', label: '상성표', body: TypeTab },
  { key: 'grade', label: '일반·희귀·전설', body: GradeTab },
  { key: 'level', label: '경험치·레벨', body: LevelTab },
  { key: 'battle', label: '전투', body: BattleTab },
  { key: 'catch', label: '포획·큐브', body: CatchTab },
  { key: 'map', label: '섬·아레나', body: MapTab },
];

/** 학생 화면 오른쪽 위 '팁' 버튼으로 여는 도움말 */
export default function Tips({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState(TABS[0].key);
  const Body = TABS.find((t) => t.key === tab)!.body;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4" role="dialog" aria-modal="true" aria-label="게임 팁">
      <div className="anim-pop flex max-h-full w-full max-w-3xl flex-col rounded-3xl border-4 border-slate-800 bg-amber-50 shadow-[0_8px_0_#1d2430]">
        <div className="flex items-center justify-between border-b-2 border-amber-200 px-5 py-3">
          <h2 className="font-game text-3xl text-slate-900">게임 팁</h2>
          <button onClick={onClose} className="min-h-12 rounded-2xl bg-slate-800 px-6 font-game text-xl text-white">
            닫기
          </button>
        </div>
        <div className="flex flex-wrap gap-2 border-b-2 border-amber-200 px-5 py-3" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`min-h-11 rounded-full px-4 text-base font-bold ${tab === t.key ? 'bg-amber-500 text-white' : 'border-2 border-amber-300 bg-white text-amber-900'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4" style={{ touchAction: 'pan-y' }}>
          <Body />
        </div>
      </div>
    </div>
  );
}
