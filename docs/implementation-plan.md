# 가상 학급 경영 시뮬레이터 구현 계획

> **작업자 안내:** 이 계획은 `docs/design/classroom-sim.md`(이하 설계 문서)의 MVP(Phase 1~3)를 TDD로 구현하기 위한 실행 계획이다. 각 태스크의 테스트를 먼저 실패시키고 구현한 뒤, 전체 테스트와 빌드로 확인한다.

**Goal:** 학생이 담임교사가 되어 4주(20일) 동안 가상 학급의 자리·모둠·규칙·갈등·행사를 결정하고, 8명 가상 학생과 4개 지표(참여·안전·공정·책임)의 변화를 돌아보는 오프라인 PWA를 만든다.

**Architecture:** 순수 함수 시뮬레이션 엔진(`domain/`)과 콘텐츠 데이터(`data/`), 로컬 저장소(`storage/`), 바닐라 TS DOM UI(`ui/`)를 분리한다. 상태는 `GameState` 하나로 관리하고, 라우터는 해시 경로(`#/home`, `#/class`, `#/decision`, `#/result`, `#/week`, `#/ending`, `#/print`)로 화면을 전환한다. 서버·API·AI·외부 요청은 없다.

**Tech Stack:** Vite, TypeScript(strict), Vanilla DOM + CSS, 인라인 SVG, Vitest, `vite-plugin-pwa`, Playwright E2E 명세(작성), `@playwright/test` 미실행 시 ego-browser로 동일 흐름 검증.

**Spec:** `docs/design/classroom-sim.md`

---

## Global Constraints

- 단일 점수·합계·등수·등급·정답 표시·패배 엔딩을 만들지 않는다. 지표는 항상 4개를 따로 보여 준다.
- 학생 8명은 가상 이름·중립 관찰 메모만 쓰고, 낙인·비하·차별·폭력·자해 표현을 쓰지 않는다. 교사를 평가하는 문구도 쓰지 않는다.
- 같은 시드 + 같은 선택 = 같은 결과(결정적). 런타임 랜덤은 시드 RNG만 사용하고, 시드 RNG는 학급 생성·사건 순서·좌석/모둠 배치에만 쓴다.
- 모든 선택지에 `effects` 1개 이상, `studentReactions` 2~3개, 이유 문장(`reason`, ≤60자)이 있어야 한다.
- 카드 24장: 의사결정 16장(주차별 4장, 선택지 2~4개) + 사건 8장(주차별 2장, 선택지 1개 관찰 또는 2개 선택). 문자열 길이 제한을 검증 스크립트로 강제한다.
- 지표는 0~100, 학생별 민감도 0.8~1.4, 초기 지표 45~70(생성 시), 학급 지표는 학생 평균을 반올림.
- 저장 키는 `classroom-sim:v1:state`, `classroom-sim:v1:runs`, `classroom-sim:v1:settings`. 완료 요약은 최대 3개. 외부 전송 0건.
- 사용자 입력(학급 별칭·예상 메모·반성 메모·최종 성찰)은 제어문자 제거·길이 제한 후 `textContent`/입력값으로만 다룬다.
- CSP 메타: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'`.
- 접근성: WCAG 2.1 AA 목표, 키보드만으로 라디오 선택→결과→다음 주→결산까지 진행, 포커스 링 유지, 터치 대상 48px, `prefers-reduced-motion` 존중, 모달은 네이티브 `<dialog>` + Esc·포커스 트랩·복귀.
- 필수 다음 단계 버튼에는 `btn-pulse`(금빛 링)를 적용하고 모션 줄이기에서 끈다.
- 수정 후 `docs/UPDATELOG.md`에 오늘 날짜 섹션으로 기록한다.

---

## 디자인 방향

- **앵커:** Organic. 교실 기록장·게시판의 따뜻한 질감을 살리되, 아동용 장식 과잉 없이 차분한 편집물처럼 만든다.
- **토큰:** 바탕은 연한 세이지 미스트(`#E4E9DB`), 카드는 오트 화이트(`#F7F7EE`), 잉크는 딥 모스(`#233128`), 주 강조는 클레이(`#9F4523`), 보조는 오커(`#9A6B1F`)·세이지(`#71866B`). 다크 테마는 딥 모스 바탕(`#1D2821`) + 샌드 텍스트(`#F1EEDF`). 지표 색은 참여=오커, 안전=세이지, 공정=클레이, 책임=딥 틸로 두고 항상 라벨·수치·패턴을 함께 쓴다.
- **타이포:** 제목은 한국어 시스템 명조 계열(`AppleMyungjo`, `Nanum Myeongjo`, `Batang`, Georgia), 본문·숫자는 웜 산세리프(`Pretendard`, `Apple SD Gothic Neo`, `Noto Sans KR`, `Malgun Gothic`). 외부 폰트 요청은 없다.
- **표면·모션:** 20~28px 둥근 모서리, 2% 그레인(인라인 SVG data URI), 부드러운 300~500ms 전환. 스크롤 리빌·패럴랙스는 쓰지 않는다.
- **차별점:** ① 4개 모둠 색으로 나뉜 4×2 **SVG 교실 배치도**가 결정에 따라 실제로 재배치되고, ② 머리말의 **네 갈래 실(지표)** 모티프와 결과 패널의 지표 변화 띠가 선택의 파장을 한눈에 보여 준다.
- **콘텐츠 원칙:** 가짜 지표·가짜 후기·장식용 영어 캡션을 넣지 않는다. 화면의 모든 문장은 실제 카드·상태·안내 문구다.

---

## 설계 문서와의 구체화 결정

1. **진행 단계 확장:** 설계 문서의 `phase`에 사건 진행용 `event`, `eventResult`를 추가한다. 흐름은 `decision → decisionResult → event → eventResult(×2) → weekSummary → (다음 주) decision` 또는 `finished`.
2. **사건 카드:** 주차별 2장, 시드로 순서를 섞어 `pendingEventIds`에 저장한다. 1번째는 화요일, 2번째는 목요일로 표시한다. `kind: "auto"`는 관찰(선택지 1개, 버튼은 "이 장면의 결과 보기"), `kind: "choice"`는 2지 선택. 일부 사건은 그 주 월요일 결정의 태그에 따라 `variants`(상황·선택지·효과)가 달라진다.
3. **교실 배치:** 8개 책상을 2행 × 4열로 그리고, 각 열을 1개 모둠(2명)으로 본다. `groups[studentId] = 0~3`, `seatOrder`는 앞줄 4명 + 뒷줄 4명(행 우선). 자리 배치 선택지는 `seatingPlan: "random" | "friends" | "quiet"`, 모둠 구성 선택지는 `groupingPlan: "friends" | "mixed" | "student"`로 배치를 결정적으로 바꾼다.
4. **관계 보정:** `relationSensitive: true`인 카드/사건은 효과 적용 후 **같은 모둠(같은 열)** 에 `close` 관계가 함께 있으면 두 학생 각각 참여 +2, `awkward` 관계가 함께 있으면 두 학생 각각 안전 -2. 관계는 시드로 생성하되 모든 학생이 가까운 관계 1개, 4명은 어색한 관계 1개를 더 갖도록 대칭 그래프를 만든다.
5. **이름·학생 생성:** 8개 고정 학생 슬롯(s1~s8: 관심사·관찰 메모·민감도)에 20개 중립 가상 이름 풀에서 시드로 8개를 뽑아 배정한다. 초기 지표는 학생×지표마다 45~70에서 시드로 정한다. 콘텐츠 팩의 `students`는 시드 4821로 생성한 검증용 프로필이다.
6. **반응·이유:** 반응은 선택지의 `studentReactions`(2~3개)를 해당 학생의 총 변화량 절댓값 큰 순서로 정렬해 보여 준다. 이유는 실제로 변화를 만든 규칙(관계 보정 포함)의 `reason`을 영향 크기 순으로 최대 3개 보여 준다.
7. **스냅샷:** `applyDecision` 시점에 그 주 시작 상태(`weekStartSnapshot`, 자기 참조 없음)를 저장한다. `redoWeek`는 스냅샷을 복원하며 완료한 이전 주차의 `history`와 지난 운영 기록은 건드리지 않는다.
8. **완료 기록:** `completeWeek`에서 4주가 끝나면 `RunSummary`를 만들어 `runs`에 최대 3개로 저장한다. 요약에는 설계 문서 필수 필드에 더해 `history`, `choices`, `story`를 넣어 "보기" 상세를 제공한다.
9. **설정의 소리:** 앱은 어떤 소리도 내지 않는다. 설정에는 "소리 없음 — 이 앱은 알림음·배경 음악을 쓰지 않아요." 안내 행만 둔다.
10. **E2E:** `tests/e2e/classroom-sim.spec.ts`를 Playwright 명세로 작성한다. 이 환경의 브라우저 정책상 실행 검증은 ego-browser로 빌드 프리뷰(`npm run preview`)에서 같은 시나리오를 수행한다.
11. **Node 검증 스크립트:** Node 24의 네이티브 TS 실행을 이용해 `scripts/validate-content.mjs`가 `src/domain/validate.ts`와 `CONTENT_PACK`을 직접 import한다. 소스 내부 import는 `.ts` 확장자를 명시한다.

---

## 파일 구조

```
classroom-sim/
├── index.html
├── package.json / package-lock.json
├── tsconfig.json / vite.config.ts / vitest.config.ts / playwright.config.ts
├── public/ (icons, manifest.webmanifest, sw는 빌드 시 생성)
├── src/
│   ├── main.ts
│   ├── app/store.ts, router.ts
│   ├── domain/types.ts, rng.ts, metrics.ts, layout.ts, students.ts, engine.ts,
│   │          content.ts, reflection.ts, validate.ts
│   ├── data/students.ts, decision-cards.ts, event-cards.ts, content.ts
│   ├── storage/local.ts
│   ├── ui/dom.ts, icons.ts, layout.ts, modal.ts, home.ts, classroom-view.ts,
│   │      decision-card.ts, result-panel.ts, week-summary.ts, ending.ts,
│   │      print-card.ts, guide.ts, settings.ts, records.ts
│   └── styles/main.css, print.css
├── scripts/validate-content.mjs
├── tests/unit/{students,engine,content,reflection,storage,store}.test.ts
├── tests/e2e/classroom-sim.spec.ts
└── docs/ (design, implementation-plan.md, UPDATELOG.md)
```

---

## Interfaces (핵심 계약)

```ts
// domain/types.ts
type MetricKey = "participation" | "safety" | "fairness" | "responsibility";
type Week = 1 | 2 | 3 | 4;
type Phase = "decision" | "decisionResult" | "event" | "eventResult" | "weekSummary" | "finished";
type DecisionResult = {
  before: Metrics; after: Metrics; deltas: Metrics;
  reactions: { studentId: string; name: string; text: string }[];
  reasons: string[];
  studentChanges: { studentId: string; name: string; deltas: Metrics; totalAbs: number }[];
  completedWeek: boolean;
};
type GameState = {
  seed: number; className: string; week: Week; phase: Phase;
  students: StudentState[]; profiles: StudentProfile[]; classMetrics: Metrics; initialMetrics: Metrics;
  history: { week: Week; metrics: Metrics }[];
  choiceLog: { week: Week; cardId: string; optionId: string; day: number }[];
  reflections: { week: Week; tags: string[]; memo: string }[];
  predicted: string; pendingCardId: string | null; pendingEventIds: string[];
  eventCursor: number; currentEventId: string | null;
  lastDecision: { cardId: string; optionId: string; result: DecisionResult } | null;
  lastEvent: { cardId: string; optionId: string; variantTag: string | null; result: DecisionResult } | null;
  weekEvents: { cardId: string; optionId: string; deltas: Metrics }[];
  finalReflection: { q: string; a: string }[];
  weekStartSnapshot: GameState | null;
  seatOrder: string[]; groups: Record<string, number>;
  settings: AppSettings; version: 1;
};

// domain/students.ts
createClass(seed: number, className: string, settings?: AppSettings): { profiles; students; classMetrics; initialMetrics; seatOrder; groups }
// domain/engine.ts
applyDecision(state, card, optionId): { state: GameState; result: DecisionResult }
beginEvents(state): GameState
applyEvent(state, event, optionId?): { state: GameState; result: DecisionResult }
advanceFromEventResult(state): GameState
completeWeek(state, reflection: { tags: string[]; memo: string }): GameState
redoWeek(state): GameState
computeClassMetrics(students): Metrics
// domain/reflection.ts
buildWeeklySummary(state): WeeklySummary
buildEnding(state): EndingReport
buildRunSummary(state, now?): RunSummary
// domain/content.ts
getDecisionCardsForWeek(week), getDecisionCardById(id), getEventCardById(id), getEventCardsForWeek(week),
getWeekEventOrder(seed, week), resolveEventVariant(event, weekTags), getWeekTheme(week), getOptionLabel(cardOrEvent, optionId, variantTag?)
// domain/validate.ts
validateContentPack(pack): { ok: boolean; errors: string[] }
// storage/local.ts
loadState/saveState/clearState, loadRuns/saveRuns/deleteRunById, loadSettings/saveSettings, clearAllData, sanitizeInput
```

---

## Task 1: 프로젝트 뼈대·타입·RNG·지표·콘텐츠 검증

**Files:** `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/domain/types.ts`, `src/domain/rng.ts`, `src/domain/metrics.ts`, `src/domain/validate.ts`, `scripts/validate-content.mjs`, `tests/unit/content.test.ts`

- [ ] Vitest로 RNG 테스트를 먼저 작성한다: 같은 시드 같은 수열, 다른 시드 다른 수열, `hashSeed("events:4821:1")` 안정성, `shuffle`이 원본을 바꾸지 않음.
- [ ] `metrics.ts` 테스트를 먼저 작성한다: `clampMetric`, `computeClassMetrics` 평균 반올림, `interpretLevel` 경계(70/69/50/49), `formatMetricChange`("3 올랐어요"/"3 낮아졌어요"/"그대로예요").
- [ ] `rng.ts`(mulberry32 + FNV-1a 해시 + `shuffle`/`pick`)와 `metrics.ts`를 구현해 통과시킨다.
- [ ] `validate.ts` 테스트를 먼저 작성한다: 유효 팩 통과, 학생 수·ID 중복·관계 대상/자기 참조·카드 수/주차 분포·선택지 수·effects/반응 수·문자열 길이·금칙어·민감도/초기값 범위 위반을 각각 오류로 잡는다.
- [ ] `validateContentPack`을 구현한다. `scripts/validate-content.mjs`는 `CONTENT_PACK`을 검증하고 실패 시 오류 목록과 함께 exit 1.
- [ ] `package.json` 스크립트: `dev`, `build`, `preview`, `test`, `test:watch`, `validate:content`, `check`(=`validate:content && test && tsc --noEmit && build`), `test:e2e`.
- [ ] 확인: `npm run test -- tests/unit/content.test.ts`(콘텐츠 작성 전까지는 데이터 누락으로 실패 → Task 2에서 통과).

## Task 2: 콘텐츠 24장·가상 학생 8명

**Files:** `src/data/students.ts`, `src/data/decision-cards.ts`, `src/data/event-cards.ts`, `src/data/content.ts`, `tests/unit/students.test.ts`

- [ ] `students.test.ts`를 먼저 작성한다: 같은 시드 `createClass` 결과 완전 동일, 다른 시드 이름/관계/지표/좌석 중 하나 이상 다름, 이름 8개 중복 없음·풀에서만 선택, 초기 지표 45~70, 민감도 0.8~1.4, 관계 1~2개·대칭·대상 존재·자기 참조 없음, 가까운 관계 4쌍·어색한 관계 2쌍, `seatOrder` 8명·`groups` 0~3.
- [ ] `data/students.ts`: 중립 이름 20개 풀, 학생 슬롯 8개(관심사 2개·관찰 메모·민감도), 반응/이유에 쓸 이름 조회 도우미.
- [ ] `data/decision-cards.ts`: 주차별 4장(총 16장). 1주 자리 배치·학급 규칙·발표 기회·아침 조회 / 2주 모둠 구성·역할 배분·갈등 중재·혼자 있는 친구 / 3주 체험 활동·예산 배분·준비 역할·홍보 / 4주 과제 부담·피드백·시험 전 분위기·마무리 행사. 각 2~3개 선택지, 모든 선택지에 장점과 부작용, 태그, 효과 규칙, 반응 2~3개.
- [ ] `data/event-cards.ts`: 주차별 2장(총 8장). 관찰 5장 + 선택 3장, 주차별 최소 1장은 월요일 결정 태그에 따른 `variants`를 가진다.
- [ ] `data/content.ts`: `CONTENT_PACK`(시드 4821 프로필), 주차 주제, 주간·최종 성찰 질문 2/3개, 반성 태그 6개.
- [ ] 확인: `npm run validate:content` 통과, `npm test -- tests/unit/students.test.ts` 통과.

## Task 3: 시뮬레이션 엔진

**Files:** `src/domain/layout.ts`, `src/domain/students.ts`, `src/domain/engine.ts`, `tests/unit/engine.test.ts`

- [ ] `engine.test.ts`를 먼저 작성한다:
  - 기본 효과 + 민감도 곱 + 반올림(음수 대칭 반올림), 조건(`noteIncludes`, `studentId`, `relation`), `selected` 대상(`focusStudentIds`), 0/100 클램프.
  - `relationSensitive` 카드에서 `close` 같은 모둠 +2 참여, `awkward` 같은 모둠 -2 안전(각 학생 1회).
  - `seatingPlan`/`groupingPlan`이 `seatOrder`·`groups`를 바꾸고 `friends`는 가까운 친구를 같은 열에, `mixed`는 가까운 친구를 다른 열에 배치.
  - 결과: `before/after/deltas`, 반응 2~3개·영향 큰 순, 이유 2~3개, 같은 입력 같은 결과, 잘못된 선택지·단계 오류 throw.
  - `applyEvent`: 관찰 카드 자동 적용, 선택 카드 옵션 필수, `variants`가 월요일 태그에 따라 적용, `choiceLog` day 기록.
  - 전체 4주 흐름: `history` 4개, `choiceLog` 12개(결정 4 + 사건 8), `finished` 도달, 주간 반성 저장.
  - `redoWeek`: 2주차 시작 스냅샷 복원, 1주차 `history` 유지, 다시 다른 선택 시 다른 결과.
- [ ] `layout.ts`: `applyLayoutPlan(state, plan, optionId)` — 4×2 좌석·모둠 결정적 배치.
- [ ] `students.ts`: `createClass` 구현.
- [ ] `engine.ts`: 위 인터페이스 구현. 불변 복사, `weekStartSnapshot` 자기 참조 금지, `initialMetrics` 유지.
- [ ] 확인: `npm test -- tests/unit/engine.test.ts` 통과.

## Task 4: 반성·결산·요약 생성

**Files:** `src/domain/reflection.ts`, `tests/unit/reflection.test.ts`

- [ ] `reflection.test.ts`를 먼저 작성한다:
  - `buildWeeklySummary`: 시작/끝 지표, 델타, 가장 큰 변화 지표(동률 시 참여→안전→공정→책임 순), 반응 2개, 사건 요약 2개, 질문 2개.
  - `buildEnding`: 지표 4개·주차 history 4개·이야기 3~4문장·금칙어 없음·학생 소회 8명·최종 질문 3개·선택 로그 12개.
  - `buildRunSummary`: 필수 필드와 `choices`/`history`/`story` 포함, 날짜 주입 가능.
- [ ] `reflection.ts` 구현. 이야기는 실제 선택 태그 빈도 + 지표 변화로만 조합하고, 부정·낙인·패배 표현을 쓰지 않는다. 학생 소회는 학생별 초기 대비 가장 크게 변한 지표와 방향에 따른 중립 문장 2종 중 시드로 고른다.
- [ ] 확인: `npm test -- tests/unit/reflection.test.ts` 통과.

## Task 5: 저장소·스토어·라우터

**Files:** `src/storage/local.ts`, `src/app/store.ts`, `src/app/router.ts`, `tests/unit/storage.test.ts`, `tests/unit/store.test.ts`

- [ ] `storage.test.ts`를 먼저 작성한다: 메모리 Storage로 자동 저장/복원, `runs` 3개 상한(최신 우선), 손상 JSON → 기본값, 입력 제어문자 제거·길이 제한(별칭 12, 예상 60, 메모 100, 성찰 200), `clearAllData`가 3개 키 삭제, 삭제 함수.
- [ ] `local.ts` 구현: 모든 접근 try/catch, `sanitizeInput(value, max)`.
- [ ] `store.test.ts`를 먼저 작성한다: 새 학급 시작 → 결정 → 사건 → 주간 반성 → 다음 주; 4주 완료 시 `runs`에 1회만 저장; 같은 시드 다시 운영은 새 기록; `redoWeek` 후 완료 기록 유지; 설정 변경 저장; 최종 성찰 답변 저장.
- [ ] `store.ts`: 위 동작 + 구독자 알림, `applySettingsToDocument`(data-theme/font-size/reduced-motion), `clearAllData`.
- [ ] `router.ts`: 해시 라우팅, 단계와 맞지 않는 경로는 현재 단계의 정규 경로로 리다이렉트, `#main` 포커스·스크롤 상단·라이브 리전 안내.
- [ ] 확인: `npm test -- tests/unit/storage.test.ts tests/unit/store.test.ts` 통과.

## Task 6: UI 기반·홈·교실 배치도·의사결정·결과·주간 반성

**Files:** `src/ui/dom.ts`, `icons.ts`, `layout.ts`, `modal.ts`, `home.ts`, `classroom-view.ts`, `decision-card.ts`, `result-panel.ts`, `week-summary.ts`, `src/styles/main.css`, `src/main.ts`, `index.html`

- [ ] `dom.ts`(`h`, `svg`, `clear`, `mount` — 텍스트는 항상 textContent), `modal.ts`(네이티브 `<dialog>`, Esc 닫기, 포커스 복귀, `confirmTwice`), `layout.ts`(스킵 링크·머리말·네 갈래 실 장식·메뉴 모달) 작성.
- [ ] `home.ts`: 별칭·시드 입력(검증·새 시드), 이어서 하기, 지난 운영 목록(보기·같은 시드로 다시·삭제 2차 확인), 수업 가이드·설정 버튼, 면책 문구.
- [ ] `classroom-view.ts`: 4지표 띠, SVG 교실 배치도(8개 `<g role="button" tabindex="0">` + 클릭·Enter·Space), 모둠 범례, 학생 목록(`role="list"`), 학생 카드(관심·메모·관계·이번 주 변화), 이번 주 안내·결정 시작 버튼.
- [ ] `decision-card.ts`: 라디오 카드 fieldset, Enter 제출, 선택 전 예상 메모(60자 카운터), 오류 `role="alert"`, 제출 시 `applyDecision` 후 `#/result`.
- [ ] `result-panel.ts`: `decisionResult`/`event`/`eventResult` 3단계 렌더, 지표 전/후 + 방향 문장 + `aria-live`, 반응·이유·성찰 질문, 사건 선택/관찰, 다음 단계·이번 주 다시 하기(확인 모달).
- [ ] `week-summary.ts`: SVG 지표 변화 그래프 + 수치, 가장 큰 변화, 반응 2개, 사건 요약, 성찰 질문 2개, 태그 최대 2개, 메모 100자, 주 마치기.
- [ ] `main.css`: Organic 토큰(라이트/다크), 타이포·버튼·카드·라디오·모달·반응형(320px까지), 포커스 링, `btn-pulse`, `prefers-reduced-motion`.
- [ ] 확인: `npm run build` 성공, ego-browser로 홈→1주차 결정→결과→사건→주간 반성 흐름 확인.

## Task 7: 최종 결산·인쇄·지난 운영·가이드·설정

**Files:** `src/ui/ending.ts`, `print-card.ts`, `guide.ts`, `settings.ts`, `records.ts`, `src/styles/print.css`

- [ ] `ending.ts`: 4지표 최종값·해석, SVG 라인 차트(4개 지표, 점·범례·`role="img"`·수치 표), 이야기, 학생 8명 소회, 최종 성찰 3문항(자동 저장), 반성 카드 인쇄·같은 시드로 다시·홈 버튼.
- [ ] `print-card.ts`: A4 2장 `.sheet`(1장: 제목·시드·지표·그래프·표·이야기·선택 로그 / 2장: 학생 한마디·주간 반성·최종 성찰·면책), 화면 미리보기 + `window.print()`, 인쇄 시 UI 숨김.
- [ ] `guide.ts`: 40분 수업 흐름, 토론 질문 6개, 인쇄 안내, 면책을 모달로 표시.
- [ ] `settings.ts`: 글자 크기·테마·모션 줄이기 즉시 적용/저장, 소리 없음 안내, 데이터 전체 삭제 2차 확인, 면책·버전.
- [ ] `records.ts`: 운영 기록 상세 모달(지표·이야기·선택 로그·태그), 같은 시드로 다시 운영.
- [ ] 확인: 빌드 후 ego-browser로 4주 완주→결산→인쇄 미리보기→지난 운영 보기·삭제 확인.

## Task 8: PWA·접근성·E2E 명세·최종 검증·문서

**Files:** `public/manifest.webmanifest`, `public/icons/*`, `vite.config.ts`, `src/main.ts`, `playwright.config.ts`, `tests/e2e/classroom-sim.spec.ts`, `docs/UPDATELOG.md`

- [ ] `vite-plugin-pwa` 설정: `registerType: "autoUpdate"`, 앱 셸·아이콘·HTML·JS·CSS 프리캐시, `virtual:pwa-register` 등록. 아이콘 192/512 PNG + 마스크 가능 아이콘 + SVG 파비콘 생성.
- [ ] `index.html`: 한국어 `lang`, 메타 설명, theme-color, CSP, 앱 제목, JS 없이도 보이는 최소 로딩 문구(외부 요청 없음).
- [ ] Playwright 명세 작성: 홈→새 학급→배치도 8명→결정→결과→사건→반성→2주차·새로고침 복원, 이번 주 다시 하기, 4주 완주→결산, 인쇄 미리보기, 지난 운영 3개 상한·삭제 2차 확인, 오프라인 새로고침·외부 요청 0건, 키보드 진행, 모션 줄이기·320px.
- [ ] ego-browser QA: 빌드 프리뷰에서 전체 흐름, 새로고침 복원, 다른 선택 비교, 4주 완주, 인쇄 PDF 페이지 수(2장 이하), 오프라인 새로고침, 320px 가로 넘침 없음, 키보드 진행, 콘솔 오류·외부 요청 0건 확인.
- [ ] `npm run check`(콘텐츠 검증 + 단위 테스트 + 타입 검사 + 빌드) 통과, 번들 gzip 크기 150KB 이하 확인.
- [ ] `docs/UPDATELOG.md`에 구현 내용 기록.

---

## Review Focus (테스트로 고정할 실패 모드)

1. **입력 경계:** 별칭·메모·성찰에 제어문자, 10만 자 문자열, HTML/스크립트 문자열이 들어와도 잘리고 문자 그대로 표시되며 레이아웃·저장이 깨지지 않는다. → `storage.test.ts`의 sanitize 테스트, `home`/`decision` 렌더에서 textContent 사용.
2. **스냅샷·복원:** `redoWeek` 뒤 스냅샷·이전 주 `history`·완료 기록이 중복/소실되지 않고, `weekStartSnapshot`이 자기 참조로 저장 불가능해지지 않는다. → `engine.test.ts` redo 테스트, `store.test.ts` 저장/복원 테스트.
3. **클램프·반올림:** 0 또는 100 근처 지표, 음수 delta(.5 포함), 민감도 소수 곱에서 결과가 결정적이고 0~100을 벗어나지 않는다. → `engine.test.ts` 경계 테스트.
4. **사건 변형·순서:** 시드에 따른 사건 순서와 월요일 태그에 따른 변형이 UI와 엔진에서 동일하게 해석되고, 관찰 카드에는 옵션 없이도 적용된다. → `engine.test.ts` 변형/순서 테스트, `content.test.ts` 변형 태그 존재 검증.
5. **접근성·키보드·모달:** 라디오는 화살표와 Enter로 제출되고, 포커스가 결과로 이동해도 보이며, 모달은 Esc로 닫히고 트리거로 포커스가 돌아오며, 320px에서 가로 스크롤이 없다. → E2E 명세 + ego-browser 수동 검증.
6. **인쇄·CSP:** 인쇄물은 A4 2장을 넘지 않고 UI·버튼이 숨으며 면책이 보인다. 빌드 결과에 인라인 스크립트/스타일이 없어 CSP 위반이 없다. → ego-browser PDF·콘솔 확인, `npm run build` 산출물 점검.

---

## 완료 기준

- `npm run validate:content` 통과: 학생 8명·카드 24장·모든 길이/금칙어/효과/반응/변형 태그 규칙.
- `npm test` 통과: students / engine / content / reflection / storage / store.
- `npx tsc --noEmit` 및 `npm run build` 통과, 초기 전송 gzip 150KB 이하.
- ego-browser로 4주 완주, 되돌리기, 다른 선택 비교, 새로고침 복원, 오프라인, 인쇄 미리보기, 지난 운영, 키보드, 320px 확인.
- `docs/UPDATELOG.md` 기록 완료.
