# 3차 개선 구현 계획 (v1.2)

> **목적:** 2차 개선 이후 제시한 발전 방향을 코드·문서·배포 준비로 구현한다.  
> **기준 문서:** `docs/improvement-plan.md`, `docs/pilot-study.md`, `README.md`, `docs/UPDATELOG.md`

**Goal:** 실제 교실 운영에서 바로 쓰이는 오프라인 교사 도구(폼 편집기·결과 모으기·프로젝터·관찰 메모·읽어 주기)와 성찰 심화(영향 학생 선택·꼬리 질문·우리 반 타임라인), 배포·검증 체계를 완성한다.

**Architecture:** 기존 Vanilla TS + 순수 함수 엔진 구조를 유지한다. 결과 공유는 압축 토큰(`fflate` deflate + base64url)으로 QR에 담고 `jsqr`로 QR 이미지를 읽어 서버 없이 교사 기기에서 집계한다. 상태에는 영향 학생 선택(`impactPicks`)만 추가하고 스냅샷·redo 규칙을 유지한다.

---

## 1. 구현 범위

### A. 교사용 도구
1. **교사용 팩 편집기 폼 UI** — 기존 JSON 편집기는 `JSON` 탭으로 유지하고, `카드 편집` 탭을 추가한다.
   - 팩 정보: 제목·설명·난이도
   - 의사결정 카드 4장: 제목·분류·상황·질문·성찰 질문, 선택지 2개의 이름·설명·태그·효과 규칙(지표·기본값·대상/조건·이유)·학생 반응 3개
   - 실시간 미리보기 카드와 실시간 밸런스 경고(`analyzePackBalance`)
   - 템플릿: 짧은 4주 미니 팩(기본 미니 팩 복제), 긴 4주 팩(기본 팩 복제, 주차별 4장)
2. **오프라인 교실 비교(결과 모으기)**
   - 학생: 결산 화면에서 `결과 공유` 모달 → 결과 JSON 파일 내려받기, 결과 QR 코드 이미지 저장, QR 문자열 복사
   - 교사: 홈/수업 운영 모드에서 `교실 비교(결과 모으기)` 모달 → 결과 JSON 여러 개·QR 이미지 파일·QR 문자열 붙여넣기로 불러오기(중복 제거, 오류 목록 표시)
   - 집계: 시드 필터, 결과 수, 지표별 평균·최솟값~최댓값, 주차별 지표 평균, 선택지별 분포 막대와 “선택이 갈린 카드” 요약. 서버·계정 없음, 불러온 결과는 세션 메모리에만 유지
3. **프로젝터 모드** — 수업 운영 모드에서 큰 글씨 전체 화면 오버레이. 타이머·현재 단계·현재 질문·이번 주 결정 카드를 크게 표시하고 타이머 시작/일시정지·질문 넘기기·닫기(Esc) 지원. 타이머/질문 상태는 수업 운영 모드와 공유
4. **수업 관찰 메모** — 수업 운영 모드에 관찰 메모 입력칸(자동 저장)과 `관찰 메모 내려받기(.json)` 추가. 파일럿 설문·체크리스트와 함께 보관
5. **읽어 주기(TTS)** — 브라우저 음성 합성(Web Speech API, 외부 요청 없음)으로 결정 카드·사건 카드·수업 질문·결산 이야기를 읽어 주는 버튼(지원 브라우저에서만 표시)

### B. 성찰 심화
6. **영향 받은 학생 선택** — 결과 패널에서 “이 선택으로 가장 크게 영향을 받은 학생”을 고르면 학생별 지표 변화·반응을 보여 주고 `impactPicks`에 저장. 다시 하기 시 현재 주 선택은 사라지고, 주간 반성·인쇄에 “고른 학생”이 표시된다.
7. **예측 불일치 꼬리 질문** — 예상과 실제가 다른 지표가 있을 때 “무엇이 달랐을까요?” 질문을 결과 패널에 표시
8. **우리 반 타임라인** — 결산 화면에 4주 타임라인(주제·월요일 결정·사건 선택·지표 변화·태그)을 시각화

### C. 접근성·설정·운영
9. **읽기 편한 간격 설정** — `readableSpacing` 토글(줄 간격·자간·단어 간격 확대), CSS `html[data-readable-spacing="true"]`
10. **저장 공간·백업 상태** — 설정에 로컬 저장 용량, 마지막 백업 시각 표시와 7일 이상 지났을 때 백업 권장 문구
11. **QA 체크리스트** — `docs/qa-checklist.md`: VoiceOver/NVDA, 200% 확대, 320px, iOS/Android 실기기, 실물 흑백 프린터, 단계별 점검표

### D. 배포·검증
12. **GitHub Pages 배포 준비·실행** — `VITE_BASE=/classroom-sim/` 빌드, `.github/workflows/deploy.yml`(Pages 배포), 가능한 경우 실제 저장소 생성·푸시·배포 후 URL 보고
13. **E2E·단위 테스트 확장** — 결과 토큰 인코딩/디코딩·집계 단위 테스트, 폼 편집기·결과 공유·집계·프로젝터·타임라인 E2E 명세, axe 검사 갱신
14. **문서** — README, UPDATELOG, 개선 계획 문서 갱신

---

## 2. 이번에도 코드로 끝내지 못하는 항목

| 항목 | 처리 |
| --- | --- |
| 실제 학급 파일럿·교사 검수 | 사람이 수행. `docs/pilot-study.md`와 `docs/qa-checklist.md` 제공 |
| VoiceOver/NVDA·실기기(iOS/Android)·실물 프린터 | 수동 QA 체크리스트 제공, 자동 axe·PDF 2장·320px·확대 레이아웃으로 대체 검증 |
| 영어 완역(UI+전 카드) | 전문 번역·검수 필요. 이번 범위 제외 |
| 관계 변화 시뮬레이션 | 엔진 재설계가 필요한 대규모 확장이라 제외 |
| HWPX 네이티브 생성 | 브라우저 인쇄·PDF 템플릿으로 유지 |
| 추가 내장 시나리오 팩·2주 과정 | 초기 번들 150KB 예산과 4주 엔진 구조 때문에 내장 추가 대신 교사용 편집기·JSON 가져오기로 지원 |

---

## 3. 데이터 모델 변경

```ts
type ImpactPick = { week: Week; cardId: string; studentId: string };
type GameState = { ...기존 필드, impactPicks: ImpactPick[] };
type AppSettings = { ...기존 필드, readableSpacing: boolean };

// 결과 공유 파일(학생 → 교사, 로컬 파일/QR)
type SharedResult = {
  kind: "classroom-sim-result";
  version: 1;
  id: string;
  seed: number;
  packId: string;
  className: string;
  date: string;
  metrics: Metrics;
  initialMetrics: Metrics;
  tags: string[];
  history: { week: Week; metrics: Metrics }[];
  choices: { week: Week; day: number; cardId: string; cardTitle: string; optionId: string; optionLabel: string; tags: string[] }[];
};
// QR 토큰: "CSIM1:" + base64url(deflateRaw(JSON.stringify(SharedResult)))
```

저장 키 추가 없음(관찰 메모는 `classroom-sim:v1:lesson-notes`, 마지막 백업 시각은 `classroom-sim:v1:last-backup`).

---

## 4. 태스크

### Task 1: 결과 공유 토큰·집계 도메인
- `fflate`, `jsqr` 의존성 추가.
- `domain/result-share.ts`: `buildSharedResult(state, now)`, `encodeResultToken(result)`, `decodeResultToken(token)`, `validateSharedResult(raw)`, `sharedResultToRunSummary(result)`, `aggregateClassroomResults(results)`.
- 집계: 시드별 필터, 지표 평균·최소·최대, 주차별 지표 평균, 카드·선택지별 선택 수·비율, 선택이 갈린 카드.
- 테스트: 토큰 왕복, 손상 토큰 거부, 결과 파일 검증, 집계 정확성·중복 제거.

### Task 2: 영향 학생 선택·타임라인·읽기 설정
- `GameState.impactPicks` 추가, 스냅샷·redo·마이그레이션 규칙 반영. `store.pickImpactStudent(studentId)`(알림 없이 저장).
- 결과 패널: 영향 학생 선택 UI, 예측 불일치 꼬리 질문. 주간 반성·인쇄에 선택 학생 표시.
- `buildEnding`에 타임라인 데이터 추가(또는 ending UI에서 조합) 후 결산 화면에 타임라인 섹션.
- `AppSettings.readableSpacing` + 설정 토글 + CSS. 마이그레이션 기본값.
- 테스트: impactPicks 저장·redo 초기화, 타임라인 데이터, 설정 마이그레이션.

### Task 3: 결과 공유 UI·교실 비교 집계 UI·타임라인 UI
- `ui/result-share.ts`: QR 생성(`qrcode`), PNG 저장, JSON 저장, 토큰 복사 모달. 결산 화면에 `결과 공유` 버튼.
- `ui/classroom-aggregate.ts`: 결과 JSON 다중 선택, QR 이미지 디코딩(`jsqr` + canvas), 토큰 붙여넣기, 시드 필터, 요약 카드·분포 막대·갈린 카드 목록. 홈 지난 운영 영역과 수업 운영 모드에 버튼.
- `ui/ending.ts`: 타임라인 섹션.
- `ui/read-aloud.ts`: TTS 버튼(지원 환경 감지, 읽기/멈춤)을 결정 카드·사건 카드·질문 덱·결산 이야기에 배치.
- 테스트: 집계 UI는 E2E·ego QA, 읽기 버튼은 존재/숨김 단위 테스트 가능 범위.

### Task 4: 교사용 팩 편집기 폼 UI
- `ui/pack-editor.ts`를 탭형(카드 편집 / JSON)으로 확장. `buildPackForm` 헬퍼로 draft 팩을 폼 입력과 동기화.
- 팩 정보, 의사결정 카드 선택(1~4주), 제목·분류·상황·질문·성찰 질문, 선택지 2개(이름·설명·태그·효과 규칙 추가/삭제·반응 3개).
- 실시간 미리보기·밸런스 경고(`analyzePackBalance`), 템플릿(미니/긴 4주). 저장 시 `store.saveCustomPack` 재사용.
- 테스트: 폼→팩 변환/역변환 단위 테스트, 기존 JSON 왕복 유지.

### Task 5: 프로젝터 모드·수업 관찰 메모
- `ui/lesson-mode.ts`: 타이머/질문 상태를 공유하는 전체 화면 오버레이(`.projector-mode`), Esc·닫기·컨트롤 동기화.
- 관찰 메모 textarea 자동 저장(`classroom-sim:v1:lesson-notes`), JSON 내려받기.
- 테스트: CSS/레이아웃 E2E·ego QA, 저장 유틸 단위 테스트.

### Task 6: 배포·CI·QA 문서·최종 검증
- `.github/workflows/deploy.yml`, Playwright E2E 새 기능 추가, 단위 테스트 전체, axe 재점검.
- `docs/qa-checklist.md`, README, UPDATELOG 갱신.
- `npm run check` 통과, ego-browser로 새 기능 전수 QA(결과 QR 왕복, 집계, 폼 편집, 프로젝터, 타임라인, TTS 버튼, 설정).
- 가능하면 GitHub 저장소 생성·푸시·Pages 배포 후 URL 확인.

---

## 5. Review Focus

1. **결과 토큰:** 큰 결과·한글 별칭·잘못된 토큰·중복 결과에서 QR 생성/디코딩·집계가 깨지지 않는다.
2. **폼 편집기:** 폼에서 고친 내용이 JSON 탭·저장 결과에 일관되게 반영되고, 이벤트/변형 카드는 JSON 탭에서 보존된다. 밸런스 경고가 실제 저장을 막지 않되 명확히 보인다.
3. **오버레이·타이머:** 프로젝터 모드를 닫거나 화면을 이탈해도 타이머 인터벌이 남지 않고, 수업 모드와 상태가 일치한다.
4. **impactPicks·redo:** 다시 하기·다음 주·완료에서 선택 학생 기록이 섞이거나 남지 않는다.
5. **접근성:** 새 모달·오버레이·버튼·QR 이미지 대체 텍스트·TTS 버튼·타임라인에 axe 치명 위반이 없고 키보드로 조작된다.
6. **번들 예산:** 새 의존성(`fflate`, `jsqr`, `qrcode`)은 동적 import로 초기 전송 gzip 150KB 이하를 유지한다.

---

## 6. 완료 기준

- `npm run check` 통과(콘텐츠·밸런스·단위 테스트·타입·빌드), 초기 전송 gzip 150KB 이하.
- ego-browser QA: 결과 QR→집계 왕복, 폼 편집 저장, 프로젝터, 타임라인, TTS 버튼, 읽기 간격, 백업 상태, 320px, axe 통과.
- 문서(`improvement-plan-v3.md`, `qa-checklist.md`, `README.md`, `UPDATELOG.md`) 갱신, 가능한 경우 배포 URL 확보.

---

## 7. 구현 결과 (2026-12-30)

- **완료**: Task 1~6의 코드·테스트·문서 구현. 단위 테스트 121개(15개 파일), 콘텐츠 검증(팩 5종), 밸런스 검증(선택지 80개), 타입 검사·빌드 통과. 초기 전송 gzip 약 142KB(150KB 이하), QR 생성(`qrcode`)·QR 해석(`jsqr`)은 지연 로딩.
- **ego-browser 확인**: 팩 편집 폼(실시간 미리보기·밸런스·JSON 동기화·긴 템플릿 저장·390px), 프로젝터 모드(상태 공유·Esc·390px), 관찰 메모(자동 저장·JSON 내려받기·새로고침 유지), 결과 공유(QR·토큰·JSON/QR 내려받기), 교실 비교(QR 이미지 해석·JSON 다중 불러오기·중복 제거·시드 필터·오류 표시·비우기·390px), 타임라인·영향 학생·인쇄 PDF 2장, 고대비/읽기 간격 설정, 백업 상태, axe-core 주요 화면·모달·프로젝터 통과.
- **배포**: GitHub Pages https://wbmaker2.github.io/classroom-sim/ 에 배포했고, GitHub Actions `check`(단위 121개·Playwright E2E 17개·axe)와 `deploy` 워크플로가 모두 통과했습니다.
- **사람이 하거나 보류**: 실제 학급 파일럿·교사 검수(`docs/pilot-study.md`), VoiceOver/NVDA·실기기·실물 프린터 점검(`docs/qa-checklist.md`), 영어 완역, 관계 변화 시뮬레이션, HWPX 네이티브 생성, 추가 내장 팩·2주 과정.
