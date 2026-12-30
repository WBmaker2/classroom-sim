# 가상 학급 경영 시뮬레이터 2차 개선 구현 계획

> **목적:** 1차 MVP 이후 제시한 개선·발전 방향을 실제 코드와 콘텐츠로 구현한다.  
> **기준 문서:** `docs/design/classroom-sim.md`, `docs/implementation-plan.md`, `docs/UPDATELOG.md`

**Goal:** 체험을 성찰로 바꾸는 비교 장치, 교사가 바로 쓰는 수업 운영 도구, 반복 플레이를 위한 시나리오 팩·편집기, 데이터 이동·인쇄 템플릿, 자동 품질 검증을 한 번에 갖춘다.

**Architecture:** 기존 Vanilla TS + 순수 함수 엔진 구조를 유지한다. 콘텐츠를 `ContentPack` 레지스트리(기본 팩 + 확장 팩 4종 + 사용자 팩)로 일반화하고, `GameState`에 팩 ID·지표 예측·주간 분기 기록을 추가하되 기존 저장 데이터는 마이그레이션으로 그대로 연다.

---

## 1. 구현 범위

### A. 성찰·비교 기능
1. **지표별 예상 → 실제 비교** — 선택 전 참여·안전·공정·책임 각각에 대해 `오름 / 그대로 / 내림` 토글(선택 사항). 결과 패널에서 예상과 실제를 나란히 보여 주고 “같았어요 / 달랐어요”를 점수 없이 표시.
2. **이번 주 분기 비교** — `이번 주 다시 하기` 시 버린 도전을 `WeekBranch`로 보관. 다시 선택한 결과 화면과 주간 반성 화면에서 이전 선택과 현재 선택의 지표 변화·선택 차이를 나란히 비교.
3. **학급 비교 보드** — 저장된 운영 2~3개를 골라 최종 지표, 주간 변화, 선택 로그 차이(다른 선택 강조), 이야기, 학생 한마디를 나란히 비교. 순위·승자 표시 없음.

### B. 수업 운영 모드
4. **수업 운영 모드(`#/lesson`)** — 40분 카운트다운 타이머(시작·일시정지·초기화, 현재 단계 강조), 토론 질문 카드 6장 넘기기, 시드 QR 코드 생성(오프라인, `qrcode` 라이브러리로 data URL 생성), 역할·질문 카드 인쇄로 이동.
5. **역할·질문 카드 인쇄(`#/print-roles`)** — A4 2장: 1장 모둠 역할 카드 4종(사회자·기록·발표·시간), 2장 토론 질문 카드 6장.
6. **시드 QR 링크** — `#/home?seed=4821&pack=core&name=...` 링크를 홈에서 읽어 시드·팩·별칭을 미리 채움. 사용자 팩은 기기에만 있으므로 QR에 팩 ID를 넣지 않고 안내 문구 표시.

### C. 콘텐츠·시나리오 확장
7. **추가 시나리오 팩 4종** — `새 학기 첫 주`, `시험 기간`, `현장체험학습`, `온라인 수업`. 각 팩은 4주 미니 팩(주차별 의사결정 1장 + 사건 2장 = 12장)으로 같은 엔진을 쓴다. 난이도 태그(`초5~6`, `중1~3`, `고1`)를 포함한다.
8. **팩 선택** — 홈에서 기본 팩·확장 팩·사용자 팩을 고르고 시작. 팩 설명·난이도·주차 주제 미리보기.
9. **교사용 카드 편집·가져오기** — JSON 텍스트/파일 가져오기, 기본 팩 복제, `custom-` 팩 ID 검증, 로컬 저장, JSON 내려받기, 삭제(진행 중 학급에서 쓰는 팩은 삭제 차단).
10. **콘텐츠 다양화** — 학생 소회 템플릿을 지표·방향별 6종으로 확장, 반응이 2개뿐인 선택지에 3번째 반응 추가, 교사용 카드 해설(개념·진행 팁) 16개 추가.

### D. 데이터·인쇄·설정
11. **백업 내보내기/가져오기** — 진행 상태·지난 운영·설정·사용자 팩을 JSON 파일로 내보내고 가져오기. 가져오기 전 검증·확인 모달, 손상 파일 오류 안내.
12. **인쇄 템플릿 3종** — `기본`, `잉크 절약(흑백 절약형)`, `워크시트(최종 성찰 빈칸형)`. 모두 A4 2장, 인쇄 미리보기 툴바에서 선택.
13. **고대비·색약 친화 모드** — 설정 토글. 테두리·텍스트 대비를 높이고 차트·지표는 색 외에 라벨·점선 패턴·수치를 유지.
14. **PWA 업데이트 UX** — `registerType: "prompt"`로 바꾸고 “새 버전이 준비됐어요 — 업데이트” 배너를 제공. 수업 중 조용한 교체 방지.

### E. 기술 품질·검증
15. **저장 스키마 마이그레이션** — 기존 v1 상태(팩 ID·예측·분기 기록 없음)를 자동 보완. 백업 가져오기와 손상 JSON 테스트.
16. **콘텐츠 밸런스 검증** — `scripts/validate-balance.mjs`: 의사결정 선택지별 가중 효과 합을 계산해 “네 지표 모두 유리/불리한 선택지”를 경고·실패 처리. 기본 팩·확장 팩 모두 통과하도록 콘텐츠 조정.
17. **자동 검증 확장** — 단위 테스트(엔진·팩·마이그레이션·백업·밸런스·라우터), Playwright E2E 명세에 새 기능·axe 접근성 검사 추가, GitHub Actions 워크플로(`.github/workflows/check.yml`) 추가, axe-core를 ego-browser에 주입해 실제 페이지 자동 접근성 점검.
18. **파일럿·교사 검수 산출물** — `docs/pilot-study.md`(40분 수업안, 사전·사후 설문, 관찰 체크리스트, 교사 검수 체크리스트). 실제 학생 파일럿·교사 검수 실행은 사람이 수행할 항목으로 남김.

---

## 2. 이번 구현에서 코드로 대체하거나 보류하는 항목

| 항목 | 처리 |
| --- | --- |
| 실제 학급 파일럿·교사 검수 | 실행은 사람이 필요하므로 수업안·설문·검수 체크리스트 문서로 제공 |
| GitHub Actions 실제 실행 | 워크플로 파일과 로컬 동등 검증까지 제공. 원격 저장소 푸시·배포는 하지 않음 |
| HWPX 네이티브 생성 | 브라우저 인쇄·PDF 저장으로 대체. HWPX 템플릿은 별도 후속 작업 |
| 영어 완역(UI+전 카드) | 콘텐츠 번역·검수 분량이 커서 이번 범위에서 제외. 팩 구조상 번역 팩 추가는 가능 |

---

## 3. 데이터 모델 변경

```ts
type PredictedDirection = "up" | "down" | "same";
type PredictionMap = Partial<Record<MetricKey, PredictedDirection>>;

type WeekBranch = {
  id: string;                 // `${week}-${timestamp/seq}`
  week: Week;
  stage: "decision" | "event" | "week";
  stageLabel: string;         // "결정 직후" | "사건 진행 중" | "주간 반성"
  decision: { cardId: string; cardTitle: string; optionId: string; optionLabel: string; deltas: Metrics; predicted: string; predictedDirections: PredictionMap } | null;
  endMetrics: Metrics;
  deltas: Metrics;            // 주 시작 대비
  eventChoices: { cardId: string; title: string; optionLabel: string; deltas: Metrics }[];
};

type GameState = { ...기존 필드,
  packId: string;                    // 기본 "core"
  predictedDirections: PredictionMap;
  weekBranches: WeekBranch[];
};

type ContentPack = { ...기존 필드,
  kind?: "core" | "mini";            // 기본 core
  description?: string;
  difficulty?: "elem" | "middle" | "high";
  weekThemes?: Record<Week, string>;
  weekDescriptions?: Record<Week, string>;
};

type RunSummary = { ...기존 필드, studentReflections?: StudentReflection[] };
type AppSettings = { ...기존 필드, contrast: "default" | "high" };
```

저장 키 추가: `classroom-sim:v1:packs` (사용자 팩). 백업 파일: `{ app: "classroom-sim", version: 1, exportedAt, state, runs, settings, packs }`.

---

## 4. 파일 구조 변경

```
src/
├── data/
│   ├── core-pack.ts          # 기본 팩(기존 콘텐츠를 ContentPack으로)
│   ├── expansion-packs.ts    # 확장 팩 4종
│   ├── teacher-notes.ts      # 카드별 교사 해설
│   └── content.ts            # CORE_PACK·PACKS·상수 재노출
├── domain/
│   ├── packs.ts              # 팩 레지스트리·사용자 팩 검증·난이도 라벨·주차 주제 조회
│   ├── balance.ts            # 콘텐츠 밸런스 분석
│   ├── content.ts            # 팩 ID를 받는 조회 함수로 확장(기본 core)
│   ├── engine.ts             # 팩·예측·분기 기록 반영
│   ├── reflection.ts         # 팩별 질문/주제, 소회 6종, 비교용 데이터
│   └── types.ts              # 위 데이터 모델
├── storage/local.ts          # 마이그레이션·백업·사용자 팩 저장
├── app/store.ts              # 팩 선택·예측·분기·백업·사용자 팩·고대비 설정
├── ui/
│   ├── home.ts               # 팩 선택·QR 쿼리 프리필·비교 보드 버튼·수업 운영 CTA
│   ├── decision-card.ts      # 지표별 예상 토글
│   ├── result-panel.ts       # 예상-실제 비교·이전 선택 비교
│   ├── week-summary.ts       # 분기 비교 카드
│   ├── comparison-board.ts   # 학급 비교 보드
│   ├── lesson-mode.ts        # 타이머·질문 덱·시드 QR
│   ├── print-roles.ts        # 역할·질문 카드 인쇄
│   ├── pack-editor.ts        # 교사용 카드 편집·가져오기
│   ├── print-card.ts         # 인쇄 템플릿 3종
│   ├── settings.ts           # 백업·고대비
│   └── layout.ts / home.ts   # 수업 운영·교사용 팩 편집 진입점
└── styles/ main.css, print.css (역할 카드·인쇄 템플릿·고대비·업데이트 배너)
scripts/validate-balance.mjs
docs/pilot-study.md
.github/workflows/check.yml
```

---

## 5. 태스크

### Task 1: 팩 기반 콘텐츠 구조와 확장 팩 4종
- `data/core-pack.ts`로 기본 팩 분리, `ContentPack`에 `kind/description/difficulty/weekThemes/weekDescriptions` 추가.
- `domain/packs.ts`: 내장 팩 + 사용자 팩 레지스트리, `registerCustomPacks`, `getPackById`, `getWeekTheme`, `getWeekDescription`, `validateCustomPack`.
- `data/expansion-packs.ts`: 4개 미니 팩(주차별 의사결정 1장 + 사건 2장, 총 12장). 각 팩에 4주 주제·설명, 주간·최종 성찰 질문, 변형 사건 최소 1장.
- `validate.ts`: `core`는 기존 16+8 엄격 규칙, `mini`는 주차별 의사결정 1~4장·사건 2장 허용. `kind/description/difficulty/weekThemes` 검증.
- 테스트: 4개 팩 검증 통과, 미니 팩 주차 분포, 잘못된 kind/주제 오류.

### Task 2: 팩 선택·사용자 팩·마이그레이션·백업
- `content.ts`/`engine.ts`/`reflection.ts`의 조회를 `packId` 기반으로 변경(기본값 `"core"`로 기존 테스트 유지).
- `GameState.packId`, `predictedDirections`, `weekBranches` 추가. `storage.migrateGameState`가 기존 v1 상태를 보완.
- `storage/local.ts`: `loadCustomPacks/saveCustomPacks`, `buildBackup/validateBackup`, 키 추가·전체 삭제.
- `store.ts`: `startNewGame(seed, className, packId)`, `saveCustomPack/deleteCustomPack`, `exportBackup/importBackup`, 사용자 팩 초기 등록.
- 테스트: 기존 상태 마이그레이션, 팩별 새 게임, 사용자 팩 검증·저장·삭제 차단, 백업 왕복·손상 파일 거부.

### Task 3: 예측-실제 비교·분기 비교
- 결정 화면에 지표별 예상 토글(오름/그대로/내림, 재클릭 해제). `applyDecision`에 예측 전달·저장.
- 결과 패널: 예상과 실제 나란히 표시(같음/다름만, 점수 없음), 이전 선택(`weekBranches`)과 현재 결정 델타 비교.
- `redoWeek`: 버린 도전을 `WeekBranch`로 저장하고 스냅샷 복원. 스냅샷·새 주 시작·완료 시 예측/분기 초기화 규칙 명시.
- 주간 반성: 분기 비교 카드(이전 도전 vs 현재 주간 결과, 단계 라벨 표시).
- 테스트: 예측 저장·초기화, 분기 기록 생성·다중 다시 하기, 비교 데이터.

### Task 4: 학급 비교 보드
- `RunSummary.studentReflections` 추가·정규화.
- `ui/comparison-board.ts`: 2~3개 운영 선택, 지표·변화량, 선택 로그 차이 강조, 이야기·학생 한마디 표시. 같은 시드/다른 시드 안내.
- 홈 지난 운영 영역에 “비교 보드” 버튼(2개 이상일 때)과 학생 한마디 포함 저장.
- 테스트: RunSummary 확장·정규화, 비교 보드 데이터 계산 함수.

### Task 5: 수업 운영 모드·역할/질문 카드 인쇄·시드 QR
- `qrcode` 의존성 추가, `ui/lesson-mode.ts`: 40분 타이머(연결 해제 시 자동 정리), 질문 덱, 시드 QR 생성(오프라인 data URL), 링크 복사.
- `ui/print-roles.ts`: A4 2장 역할 카드 4종 + 질문 카드 6장.
- 라우터 `/lesson`, `/print-roles` 추가(게임 없어도 접근), 해시 쿼리 파싱(`#/home?seed=...&pack=...&name=...`)과 홈 프리필.
- 홈 수업 운영 CTA, 게임 메뉴 항목, CSS.
- 테스트: 라우터 새 경로·쿼리 정규화, QR URL 생성 함수 단위 테스트.

### Task 6: 콘텐츠 다양화·교사 해설·밸런스 검증
- 학생 소회 템플릿 6종(지표·방향별)+중립 4종, 반응 2개 선택지에 세 번째 반응 추가.
- `data/teacher-notes.ts` 16개 카드 해설(핵심 개념·토론 팁) → 수업 가이드/운영 모드에서 확인 가능.
- `domain/balance.ts` + `scripts/validate-balance.mjs`: 가중 효과 합 계산, 의사결정 선택지의 “전 지표 유리/불리” 탐지. 기본 팩·확장 팩 통과할 때까지 콘텐츠 조정.
- 테스트: 밸런스 분석, 소회 다양성(같은 지표 8명 반복 최소화), 해설 16개 존재.

### Task 7: 인쇄 템플릿·고대비·백업 UI·PWA 업데이트 UX
- 인쇄 미리보기 템플릿 3종(기본·잉크 절약·워크시트), 템플릿별 인쇄 CSS·PDF 2장 유지.
- 설정: 고대비·색약 친화 토글, 백업 내보내기/가져오기(확인 모달·오류 표시), 데이터 전체 삭제에 사용자 팩 포함.
- `html[data-contrast="high"]` 토큰, 차트 패턴 유지.
- PWA `registerType: "prompt"`, `#update-banner` 및 업데이트 버튼.
- `ui/pack-editor.ts`: JSON 편집·파일 가져오기·내려받기·저장·삭제. 홈 팩 선택 UI와 연결.
- 테스트: 설정 정규화, 백업 UI 함수, 인쇄 템플릿 렌더(가능한 범위), 빌드.

### Task 8: E2E·접근성·CI·문서
- Playwright E2E에 새 기능 시나리오 추가 + `@axe-core/playwright` 검사.
- `.github/workflows/check.yml`: Node 24, 검증·단위·밸런스·빌드·Playwright.
- ego-browser로 전 기능 QA: 예측 비교, 분기 비교, 비교 보드, 수업 운영 모드, QR, 역할 카드 인쇄 PDF 2장, 3개 인쇄 템플릿 PDF 2장, 팩 선택·확장 팩 완주, 사용자 팩 가져오기·시작, 백업 내보내기/가져오기, 고대비, 오프라인, 320px, 스크린리더 대체 텍스트, axe-core 점검.
- `docs/pilot-study.md`, `README.md`, `docs/UPDATELOG.md` 갱신.

---

## 6. Review Focus

1. **팩 경계:** 팩 ID가 상태·선택 로그·이야기·질문·인쇄·비교 보드까지 일관되게 따라가고, 없는 팩 ID는 안전하게 기본 팩으로 마이그레이션된다.
2. **분기·스냅샷:** 다시 하기를 반복해도 스냅샷 자기 참조·분기 중복·이전 주 기록 소실이 없고, 예측·분기 데이터가 다음 주로 새지 않는다.
3. **백업·사용자 팩:** 손상 JSON, 악의적 긴 문자열, 잘못된 팩 ID·과도한 크기 파일이 저장소를 깨뜨리지 않고 오류를 보여 준다.
4. **인쇄:** 세 템플릿 모두 A4 2장을 넘지 않고 UI를 숨기며 면책 문구를 포함한다. 잉크 절약형은 흑백에서도 그래프·표가 읽힌다.
5. **타이머·QR:** 운영 모드 타이머가 화면 이탈 후에도 남지 않고, QR은 외부 요청 없이 생성되며 사용자 팩은 공유되지 않음을 안내한다.
6. **접근성:** 새 토글·타이머·질문 덱·비교 보드·JSON 편집기가 키보드로 동작하고, axe 치명 위반이 없으며, 고대비에서도 대비가 4.5:1 이상이다.

---

## 7. 완료 기준

- `npm run validate:content` + `npm run validate:balance` 통과(기본 팩 + 확장 팩 4종).
- `npm test` 전체 통과, `npm run build` 통과, 초기 전송 gzip 150KB 이하 유지.
- ego-browser QA 시나리오 통과, 인쇄 PDF 2장(3종 템플릿·역할 카드) 확인, 오프라인·320px·axe 점검.
- `docs/pilot-study.md`, `README.md`, `docs/UPDATELOG.md` 갱신.
