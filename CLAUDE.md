# 수학 몬스터 아일랜드 — 프로젝트 규칙

중학교 2학년 수학 수업용 몬스터 수집 웹게임. 학생 약 30명이 갤럭시탭 S10 FE+로 QR을 찍고 접속한다.
교사 콘솔은 전자칠판에 띄운다. 계획서: "수학 몬스터 아일랜드 개발 계획서" (Claude 문서).

## 바뀌지 않는 규칙

- 학생은 회원가입·설치 없이 QR로 접속한다. Firebase **익명 로그인**을 반드시 쓴다.
- 몬스터는 모두 오리지널. 기존 게임(포켓몬 등)의 캐릭터, 이름, 그림, UI를 쓰거나 닮게 만들지 않는다.
- 문제와 몬스터 디자인은 중학교 2학년까지 배운 개념만 쓴다 (루트, 이차함수 등 금지).
- 게임 전체 다운로드 10MB 이하, 태블릿에서 초당 30프레임 이상.
- 화면 점멸은 1초에 3번을 넘지 않고, 설정에서 끌 수 있어야 한다.
- 터치 대상은 최소 44px, 글자는 본문 16px 이상.

## 기술

- Vite + React 19 + TypeScript (strict)
- 3D 섬: Three.js + @react-three/fiber, 직교 카메라 iso 뷰, 로우폴리
- UI: Tailwind CSS v4
- 데이터: `src/data/monsters.ts` 하나에 몬스터 29종, 속성 상성, 등급 수치, 전투 공식
- 서버: Firebase (Spark 무료 요금제, 동시 연결 100 한도) — 3단계부터

## 2단계 구조 메모

- 게임 상태: `src/game/store.ts` (기기 localStorage + `src/net/session.ts`가 Firebase `saves/{이어하기 코드}`에 저장)
- 서버: `src/net/backend.ts` — Firebase 설정이 없으면 같은 브라우저 탭끼리만 연결되는 데모 모드
- 교사 콘솔: `?teacher` (또는 `#teacher`), 학생 접속: `?room=ABCD` (또는 `#room-ABCD`)
- 학생 이름은 학번 대신 `src/data/names.ts`의 영어식 이름을 자동 지정 (같은 반에 겹치면 다른 이름)
- 문제 생성기: `src/data/problems.ts` (8속성 × 난이도 3, 분수는 `[a/b]`, 순환마디는 숫자 뒤 U+0307)
- 몬스터 그림: AI 그림이 생기면 `public/monsters/<id>.webp`에 넣고 `src/ui/MonsterSprite.tsx`의 `ART_READY`에 id 추가

## 4단계 구조 메모

- 대전 판정: `src/pvp/resolve.ts` — 서버가 판정하지 않고, 두 기기가 같은 대전 기록으로 같은 결과를 계산한다
- 짝 맞추기: 대기열에 들어온 순서대로 1-2번, 3-4번 … (대전 id = 두 uid + 먼저 들어온 시각)
- 대전 기록: `classes/{room}/arena/matches/{id}` 아래 학생별 칸(players/{uid}, rounds/rN/{uid})에만 쓴다
- 라운드 난이도: 1~2라운드 1단계, 3~4라운드 2단계, 그 뒤 3단계 · 보상: 승리 수리 큐브 +3, 참가 +1

## 12월 7일 구조 메모
- 레벨: src/data/monsters.ts (levelFactor, expToNext, expForWin, maxHp/attackDamage/counterDamage의 lv 인자). Owned에 lv/exp.
- 팀: store.party(uid 3개, 종류 중복 불가), fixParty/setParty/myParty. TEAM_SIZE=3, ARENA_MIN_KINDS=5(종류 수).
- 섬: src/game/map.ts ISLANDS(초록 0,0 / 노랑 40,-40 / 회색 -40,-40 / 아레나 0,-42). 화면 오른쪽 = 월드 (+x,-z), 화면 위 = (-x,-z). 섬별 출현 속성은 ISLANDS.attrs.
- 친구 위치: src/net/session.ts (800ms, 이동 시만, 15초 하트비트), classes/{room}/pos/{uid}, ClassInfo.showOthers.
- PvP 몬스터 변경: RoundEntry.switchTo, resolve.ts applySwitch.
- PvP 레벨 보정(12/9): 대전은 모두 Lv.1 기준으로 계산, 팀 평균 레벨이 높은 쪽만 차 1마다 공격력·체력 +1%, 최대 +2% (monsters.ts pvpLevel, Side.blv). 목표: 레벨 차가 아무리 커도 높은 쪽 승률 66% 이하 (scripts/sim/pvplevel.ts: 1:1 최대 약 56%, 3:3 최대 약 63%). 야생 전투는 레벨당 10% 그대로.
- 아레나 규칙 팝업: src/pvp/ArenaRules.tsx — 아레나에 들어올 때마다 뜨고, 대기실 '규칙' 버튼으로 다시 본다. 수치는 monsters.ts·PvpBattle.tsx 상수에서 가져온다.

## 12월 8일 소리·도감 메모
- 소리: `src/audio/sound.ts` (Web Audio 로 즉석 합성, 소리 파일 없음). 배경음 테마 grass/desert/volcano/sea/arena/battle/pvp, 효과음 hit/weakHit/counter/throw/capture/escape.
- `src/audio/MusicDirector.tsx` 가 mode 와 플레이어 위치(0.5초마다)로 테마를 고른다. 설정 settings.music / settings.sfx 로 끌 수 있다. 첫 터치 때 소리 장치를 깨운다(태블릿 자동 재생 제한).
- 전투 문제 화면의 '← 이전' 버튼(전투당 1번, backUsed): 턴을 쓰지 않고 메뉴로 돌아가며, 다시 풀면 방금과 다른 문제가 나온다(Battle.tsx startQuestion).
- 도감 공유(12/10): src/net/dexShare.ts(상태·흐름) + src/ui/DexShare.tsx(버튼·팝업) + src/game/ShareAnchors.tsx(친구 머리 위 화면 좌표). 데이터는 각자 칸 classes/{room}/students/{uid}/share/{req|ans|dex} 에만 써서 보안 규칙 변경 없음. 버튼 1.5칸 이내, 3칸보다 멀어지면·20초 무응답이면 자동 취소, 거부·취소 뒤 같은 친구 30초 대기. 동시에 서로 요청하면 uid 작은 쪽이 상대 요청에 답한다. 친구 위치 보이기가 꺼져 있으면 버튼이 안 뜬다. 전투(encounter·battle)·아레나(arena·pvp) 중인 학생은 pos 에 b:'battle'|'pvp' 를 한 번 보내고, 친구 화면에는 회색 '전투 중 · 공유 불가' 버튼이 뜬다(요청 중이었다면 취소). 받은 요청 창은 배경을 막지 않아 조이스틱으로 움직일 수 있다(멀어지면 자동 취소).
- 감정 표현(12/11): src/game/emote.ts(EMOTES 10개, 키 1~9·0) + src/ui/Emotes.tsx(화면 아래 '감정' 버튼·말풍선). 누르면 pos 에 e(번호)·et(시각)를 실어 바로 보내고, 친구 화면에서 3초 동안 머리 위 말풍선. 1초에 한 번까지(서버 쓰기 줄이기). 섬 화면에서만, 친구 위치 보이기가 꺼져 있으면 나만 보인다.
- 상성 화살표 비(12/11): src/ui/Battle.tsx ArrowRain(RAIN_MS 2.2초, 화살표 12개) + index.css rainUp/rainDown. 등장 문구 뒤·몬스터 변경 때 rain 값을 올려 재생. typeBonus 로 유리(▲ 초록, 위로)·불리(▼ 빨강, 아래로) 판정, 서로 같으면 안 나옴. 튜토리얼에서는 안 나옴.
- 팁(12/10): 학생 화면 오른쪽 위 '팁' 버튼 → src/ui/Tips.tsx (탭: 상성표·일반/희귀/전설·경험치/레벨·전투·포획/큐브·섬/아레나). 수치는 모두 monsters.ts·store.ts·PvpBattle.tsx 상수에서 가져오므로 수치를 바꾸면 팁도 따라 바뀐다.
- 도감: 잡은 몬스터를 누르면 아래에 설명 카드(디자인 설명, 사는 곳, 출제 단원, 능력치).

## 12월 9일 방어·속도 메모
- 방어: defenseFactor = 1 + (30 − 방어)/100 (받는 데미지에 곱함). 속도: speedFactor = 1 + min(0.4, max(0, (내 속도 − 상대 속도) × 0.02)) (공격하는 쪽이 빠를 때만). 기본 능력치(레벨 미반영)로 계산.
- attackDamage·counterDamage 둘 다 적용 → 야생 전투와 PvP(resolve.ts) 모두 반영. 정답이 빗나가는 확률 요소는 넣지 않았다(PvP 두 기기 판정 일치, 정답은 언제나 맞음).
- 시뮬레이션: `node --experimental-strip-types scripts/sim/balance.ts` — 같은 등급 1:1 승률이 20~82% → 42~62%로 좁혀짐. 이때 능력치 13종을 조정(등급 합계 유지).
- 같은 날 2차 조정: 3:3 팀 대전 시뮬레이션(scripts/sim/team3.ts, 자동 탐색 tune.ts, 검증 verify.ts)으로 6종(미지몽·꺽쇠악어·삼각돌이·평행거북·제비문어·주사위냥) 추가 조정. 3:3 승률 희귀 45~58%, 전설 44~57%.

## 문제은행 메모
- 방정식 속성 문제는 `src/data/equationBank.ts`(연산학습지 3단원 '방', scripts/build_eq_bank.py). tier basic/rare/legend 로 일반·희귀·전설을 따로 낸다.
- 확률 속성 문제는 `src/data/probBank.ts`(연산학습지 8단원, scripts/build_prob_bank.py). 문제 난이도로 basic/rare/legend. 그림·표 `public/figs/prob/*.webp` (scripts/export_prob_figs.py). 확률 정답은 분수([a/b])가 많다. 이제 8속성 모두 문제은행을 쓰고 자동 생성기(build, ri)는 지웠다.
- 사각형 속성 문제는 `src/data/quadBank.ts`(연산학습지 6단원, scripts/build_quad_bank.py). 문제 난이도로 basic/rare/legend 를 나눴다(쪽 기준 아님). 그림 `public/figs/quad/*.webp` (scripts/export_quad_figs.py). 학습지 원본에 6.2의 35~39번은 없다.
- 삼각형 속성 문제는 `src/data/triangleBank.ts`(연산학습지 5단원_2, scripts/build_tri_bank.py). basic = 1·2·7·8·9쪽, adv = 나머지. 도형 그림은 학습지에서 잘라 낸 `public/figs/tri/*.webp` (scripts/export_tri_figs.py), Figure 타입 `{type:'img', src}`.
- 함수 속성 문제는 `src/data/functionBank.ts`(연산학습지 4단원, scripts/build_func_bank.py). 새 문제은행은 BankItem 형식으로 만들고 problems.ts 의 bankProblem 으로 연결. 그림은 fig {type:'svg'} 또는 {type:'numberline'}.
- 부등식 속성 문제는 `src/data/inequalityBank.ts`(연산학습지 3단원, 자동 생성: scripts/build_ineq_bank.py). 그림은 Problem.fig → FigureBox(작게, 누르면 팝업, 다시 누르면 닫힘). 보기가 ①~④ 그림 번호인 문제는 fixed(섞지 않음).
- 일차식 속성 문제는 `src/data/linearBank.ts`(연산학습지 2단원 350문항, 자동 생성). 고칠 때는 `scripts/build_linear_bank.py`의 원자료를 고치고 다시 실행. 일반=1·3·6쪽(tier basic), 희귀·전설=나머지(adv).
- 수 속성 문제는 `src/data/numberBank.ts`(동아출판 연산학습지 1단원 68문항)에서만 낸다. 일반=순환마디·점 찍기, 희귀=분수→순환소수·10의 거듭제곱, 전설=순환소수→분수. 정답·오답은 원자료에서 계산.
- 수준별 문제집(12/11): `src/data/levelBank.ts` (LEVEL_BANK, BankItem + attr, id 는 'lv-' 로 시작). 동아출판 중등 수준별문제집 2-1(1~4단원)·2-2(5~8단원) 소단원 평가만(대단원 평가 제외). 원자료 `scripts/level_data/a1~a5.py`(2-1), `b5~b8.py`(2-2) → `python3 scripts/build_level_bank.py`. 그림은 `scripts/export_level_figs.py /tmp/lv/h1 /tmp/lv/h2`(200dpi 쪽 그림)로 `public/figs/lv/` 에 잘라 둠. tier: 기초=basic, 기본=adv, 발전=legend. 많은 단계·많은 정보·루트가 필요한 문제, 보기가 그림인 문제, 과정 채우기 문제는 뺐다. 7단원은 삼각형/사각형 속성으로 나눔.
- 출제 규칙(problems.ts bankProblem): 속성마다 기존 은행 + LEVEL_BANK 를 합쳐서 일반(1)=basic, 희귀(2)=rare+adv, 전설(3)=legend+adv. 일차식·부등식도 이제 bankProblem 을 쓴다. 수는 numberBank 와 LEVEL_BANK 를 반반. 확인용 빌드 ?pid=lv-a80-4 처럼 특정 문제.
- 다음에 도형 문제를 넣을 때: 도형 그림은 문제 상자 크기(화면 높이 약 1/3)에 맞춰 줄여서 보여 주고, 그림을 누르면 화면 가운데 팝업으로 크게 보이게 한다(사용자 요청).

## 배포
- GitHub `5012345/mathmon` 의 main 에 올리면 GitHub Actions(.github/workflows/firebase-hosting-merge.yml)가 빌드해서 Firebase Hosting `mathmon-edc1c` 에 배포한다. 주소: https://mathmon-edc1c.web.app (교사: `?teacher`)
- 시크릿 FIREBASE_SERVICE_ACCOUNT_MATHMON_EDC1C (firebase init hosting:github 로 등록). Realtime DB 는 asia-southeast1, 규칙은 database.rules.json 과 같게 콘솔에 게시함(규칙을 바꾸면 콘솔에도 다시 게시하거나 `firebase deploy --only database`).

## 작업 방식

- 한 번에 한 기능만 만든다.
- 끝낼 때마다 `npm run build`(타입 검사 포함)가 통과해야 한다.
- 수치(상성 +3, 등급 0/+3/+6, 반격 기본 데미지 = 상대 공격력의 절반, 방어·속도 배율, 포획률 등)는 초안이다. 시뮬레이션에서 문제가 생기면 `monsters.ts`에서만 고친다.

## 개발 단계

1. 준비: 프로젝트 뼈대, 섬 탐험 (완료)
2. 혼자 하기: 야생 몬스터 발견 연출, 2D 수학 전투, 수리 큐브 포획, 튜토리얼, 아레나 입장 조건(몬스터 5마리 이상) (완료)
3. 도감과 콘솔: 익명 로그인·저장(이어하기 코드), 영어식 이름 자동 지정, 교사 콘솔, QR (완료)
4. PvP 아레나: 대기열, 동시 풀이 턴제 대전(연속 정답 120%, 12/14 변경 — 이전: 먼저 정답 120%) (완료)
