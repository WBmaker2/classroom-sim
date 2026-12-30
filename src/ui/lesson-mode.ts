// 수업 운영 모드: 40분 타이머, 토론 질문 덱, 시드 QR 코드, 프로젝터 모드,
// 수업 관찰 메모(자동 저장·내려보내기), 읽어 주기(TTS), 교실 비교(결과 모으기) 입구.

import { store } from "../app/store.ts";
import { getTeacherNote, type TeacherNote } from "../data/teacher-notes.ts";
import { getDecisionCardById, getDecisionCardForWeek } from "../domain/content.ts";
import { getPackById, isBuiltinPackId, packDifficultyLabel, packKindLabel } from "../domain/packs.ts";
import { buildSeedShareUrl } from "../domain/share.ts";
import { loadLessonNotes, saveLessonNotes } from "../storage/local.ts";
import { openClassroomAggregateModal } from "./classroom-aggregate.ts";
import { CLASS_GUIDE_FLOW, DISCUSSION_QUESTIONS } from "./guide.ts";
import { h } from "./dom.ts";
import { iconArrowLeft, iconDownload, iconPrint, iconProjector, iconRefresh } from "./icons.ts";
import { createReadAloudButton } from "./read-aloud.ts";

const TOTAL_SECONDS = 40 * 60;
const STEP_STARTS = [0, 5 * 60, 20 * 60, 30 * 60, 38 * 60];
const NOTES_MAX = 5000;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = String(Math.floor(safe / 60)).padStart(2, "0");
  const seconds = String(safe % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function stepIndexForRemaining(remaining: number): number {
  const elapsed = TOTAL_SECONDS - remaining;
  let index = 0;
  STEP_STARTS.forEach((start, i) => {
    if (elapsed >= start) index = i;
  });
  return index;
}

function compactDate(date: Date): string {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}

function downloadJson(filename: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function renderLessonMode(): HTMLElement {
  const game = store.getGame();
  const pack = getPackById(game?.packId);
  let remaining = TOTAL_SECONDS;
  let running = false;
  let timerId: number | null = null;
  let lastTick = 0;
  let activeStep = -1;
  let questionIndex = 0;
  let rootElement!: HTMLElement;

  // 프로젝터 오버레이와 공유하는 요소 참조
  let projectorElement: HTMLElement | null = null;
  let projectorClock: HTMLElement | null = null;
  let projectorStep: HTMLElement | null = null;
  let projectorTimerButton: HTMLButtonElement | null = null;
  let projectorQuestionCount: HTMLElement | null = null;
  let projectorQuestionText: HTMLElement | null = null;
  let projectorCleanup: (() => void) | null = null;

  const timerText = h("span", { class: "timer-clock", id: "lesson-timer" }, formatClock(remaining));
  const stepStatus = h("p", { class: "timer-step-status", "aria-live": "polite" });
  const timerHint = h("p", { class: "timer-hint", role: "status" }, "시작을 누르면 40분이 줄어들어요. 소리는 나지 않아요.");

  const stepItems = CLASS_GUIDE_FLOW.map((step, index) =>
    h(
      "li",
      { class: "lesson-step", "data-step": String(index) },
      h("span", { class: "lesson-step-time" }, step.time),
      h(
        "div",
        { class: "lesson-step-copy" },
        h("strong", {}, `${index + 1}단계 · ${step.title}`),
        h("p", {}, step.detail),
      ),
    ),
  );

  const syncProjectorTimer = (): void => {
    if (!projectorElement) return;
    if (projectorClock) projectorClock.textContent = formatClock(remaining);
    const index = stepIndexForRemaining(remaining);
    if (projectorStep) {
      projectorStep.textContent =
        remaining > 0
          ? `지금 단계: ${index + 1}단계 · ${CLASS_GUIDE_FLOW[index].title} (${CLASS_GUIDE_FLOW[index].time})`
          : "40분이 모두 지났어요. 정리하고 이야기를 나눠 보세요.";
    }
    if (projectorTimerButton) {
      projectorTimerButton.textContent = running ? "일시정지" : remaining === 0 ? "다시 시작" : remaining === TOTAL_SECONDS ? "타이머 시작" : "계속하기";
    }
  };

  const syncProjectorQuestion = (): void => {
    if (!projectorElement) return;
    if (projectorQuestionCount) projectorQuestionCount.textContent = `질문 ${questionIndex + 1} / ${DISCUSSION_QUESTIONS.length}`;
    if (projectorQuestionText) projectorQuestionText.textContent = DISCUSSION_QUESTIONS[questionIndex];
  };

  const syncTimerUi = (): void => {
    timerText.textContent = formatClock(remaining);
    const index = stepIndexForRemaining(remaining);
    stepItems.forEach((item, i) => {
      const active = i === index && remaining > 0;
      item.classList.toggle("is-active", active);
      if (active) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
    if (index !== activeStep) {
      activeStep = index;
      const step = CLASS_GUIDE_FLOW[index];
      stepStatus.textContent = remaining > 0 ? `지금 단계: ${index + 1}단계 · ${step.title} (${step.time})` : "40분이 모두 지났어요. 정리하고 이야기를 나눠 보세요.";
    }
    timerPanel.classList.toggle("is-running", running);
    startPauseButton.replaceChildren(h("span", {}, running ? "일시정지" : remaining === 0 ? "다시 시작" : remaining === TOTAL_SECONDS ? "타이머 시작" : "계속하기"));
    syncProjectorTimer();
  };

  const stopTimer = (): void => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    running = false;
  };

  const applyElapsed = (): void => {
    if (!running) return;
    const now = Date.now();
    const elapsed = Math.floor((now - lastTick) / 1000);
    if (elapsed <= 0) return;
    lastTick += elapsed * 1000;
    remaining = Math.max(0, remaining - elapsed);
    if (remaining === 0) {
      stopTimer();
      timerHint.textContent = "40분이 모두 지났어요. 정리하고 이야기를 나눠 보세요.";
    }
    syncTimerUi();
  };

  const startPauseButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-primary btn-lg",
      onClick: () => {
        if (running) {
          applyElapsed();
          stopTimer();
          timerHint.textContent = "잠시 멈췄어요. 준비되면 계속하기를 눌러 주세요.";
          syncTimerUi();
          return;
        }
        if (remaining === 0) remaining = TOTAL_SECONDS;
        running = true;
        lastTick = Date.now();
        timerHint.textContent = "타이머가 움직이고 있어요.";
        timerId = window.setInterval(() => {
          // 화면을 떠난 뒤에는 인터벌과 프로젝터 오버레이를 스스로 정리한다.
          if (!rootElement.isConnected) {
            stopTimer();
            projectorCleanup?.();
            return;
          }
          applyElapsed();
        }, 250);
        syncTimerUi();
      },
    },
    h("span", {}, "타이머 시작"),
  ) as HTMLButtonElement;

  const resetTimer = (): void => {
    stopTimer();
    remaining = TOTAL_SECONDS;
    activeStep = -1;
    timerHint.textContent = "타이머를 40분으로 되돌렸어요.";
    syncTimerUi();
  };

  const resetButton = h(
    "button",
    { type: "button", class: "btn btn-secondary btn-lg", onClick: resetTimer },
    iconRefresh(),
    h("span", {}, "초기화"),
  );

  const timerPanel = h(
    "section",
    { class: "panel lesson-timer-panel", "aria-labelledby": "lesson-timer-title" },
    h("p", { class: "eyebrow" }, "40분 수업"),
    h("h2", { id: "lesson-timer-title", class: "panel-title" }, "수업 타이머"),
    h("p", { class: "panel-hint" }, "개인 플레이 15분 → 반성 카드 10분 → 모둠 토론 15분 흐름에 맞춰 시간을 살펴보세요."),
    h("div", { class: "timer-display", role: "timer", "aria-label": "남은 수업 시간" }, timerText, h("span", { class: "timer-total" }, "/ 40:00")),
    stepStatus,
    h("div", { class: "timer-controls" }, startPauseButton, resetButton),
    timerHint,
    h("ol", { class: "lesson-steps", "aria-label": "40분 수업 단계" }, stepItems),
  );

  // 토론 질문 덱
  const questionCount = h("span", { class: "question-count" }, `질문 1 / ${DISCUSSION_QUESTIONS.length}`);
  const questionText = h("p", { class: "question-text", "aria-live": "polite" }, DISCUSSION_QUESTIONS[0]);
  const syncQuestion = (): void => {
    questionCount.textContent = `질문 ${questionIndex + 1} / ${DISCUSSION_QUESTIONS.length}`;
    questionText.textContent = DISCUSSION_QUESTIONS[questionIndex];
    syncProjectorQuestion();
  };
  const prevQuestion = h(
    "button",
    {
      type: "button",
      class: "btn btn-secondary",
      onClick: () => {
        questionIndex = (questionIndex - 1 + DISCUSSION_QUESTIONS.length) % DISCUSSION_QUESTIONS.length;
        syncQuestion();
      },
    },
    "← 이전 질문",
  );
  const nextQuestion = h(
    "button",
    {
      type: "button",
      class: "btn btn-primary",
      onClick: () => {
        questionIndex = (questionIndex + 1) % DISCUSSION_QUESTIONS.length;
        syncQuestion();
      },
    },
    "다음 질문 →",
  );

  const questionReadButton = createReadAloudButton(
    () => DISCUSSION_QUESTIONS[questionIndex],
    "질문 읽어 주기",
  );

  const questionPanel = h(
    "section",
    { class: "panel lesson-question-panel", "aria-labelledby": "lesson-question-title" },
    h("p", { class: "eyebrow" }, "모둠 토론"),
    h("h2", { id: "lesson-question-title", class: "panel-title" }, "토론 질문 카드"),
    h("p", { class: "panel-hint" }, "한 장씩 넘기며 모둠 토론에 활용하세요. 질문 카드는 인쇄해서 책상 위에 놓아도 좋아요."),
    questionReadButton ? h("div", { class: "read-aloud-row" }, questionReadButton) : null,
    h(
      "div",
      { class: "question-deck" },
      questionCount,
      questionText,
      h("div", { class: "question-controls" }, prevQuestion, nextQuestion),
    ),
  );

  // 프로젝터 모드: 타이머·현재 단계·현재 질문·이번 주 결정 카드를 큰 글씨로 보여 준다.
  const closeProjector = (): void => {
    projectorCleanup?.();
  };

  const openProjector = (): void => {
    if (projectorElement) return;
    const currentGame = store.getGame();
    const currentPack = getPackById(currentGame?.packId);
    const week = currentGame?.week ?? 1;
    const card =
      (currentGame?.pendingCardId ? getDecisionCardById(currentGame.pendingCardId, currentGame.packId) : undefined) ??
      getDecisionCardForWeek(week, 0, currentPack.packId);
    const theme = currentPack.weekThemes?.[week] ?? "이번 주 이야기";
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const pClock = h("p", { class: "projector-clock", role: "timer", "aria-label": "남은 수업 시간" }, formatClock(remaining));
    const pStep = h("p", { class: "projector-step" });
    const pTimerButton = h(
      "button",
      { type: "button", class: "btn projector-btn projector-btn-primary", onClick: () => startPauseButton.click() },
      "타이머 시작",
    ) as HTMLButtonElement;
    const pResetButton = h("button", { type: "button", class: "btn projector-btn", onClick: resetTimer }, "40분으로 초기화");
    const pQuestionCount = h("p", { class: "projector-question-count" });
    const pQuestionText = h("p", { class: "projector-question" });
    const pPrevButton = h(
      "button",
      { type: "button", class: "btn projector-btn", onClick: () => prevQuestion.click() },
      "← 이전 질문",
    );
    const pNextButton = h(
      "button",
      { type: "button", class: "btn projector-btn projector-btn-primary", onClick: () => nextQuestion.click() },
      "다음 질문 →",
    );
    const pCloseButton = h(
      "button",
      { type: "button", class: "btn projector-btn projector-close", onClick: closeProjector },
      "닫기 (Esc)",
    );

    const root = h(
      "div",
      {
        class: "projector-mode",
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "projector-title",
        tabindex: "-1",
      },
      h(
        "header",
        { class: "projector-head" },
        h(
          "div",
          {},
          h("p", { class: "projector-eyebrow" }, "프로젝터 모드 · 큰 화면용"),
          h("h2", { id: "projector-title", class: "projector-title" }, "수업 진행 화면"),
        ),
        pCloseButton,
      ),
      h(
        "div",
        { class: "projector-main" },
        h(
          "section",
          { class: "projector-timer-block", "aria-label": "수업 타이머" },
          h("p", { class: "projector-label" }, "남은 시간"),
          pClock,
          pStep,
          h("div", { class: "projector-actions" }, pTimerButton, pResetButton),
        ),
        h(
          "div",
          { class: "projector-side" },
          h(
            "section",
            { class: "projector-question-block", "aria-label": "토론 질문" },
            pQuestionCount,
            pQuestionText,
            h("div", { class: "projector-actions" }, pPrevButton, pNextButton),
          ),
          h(
            "section",
            { class: "projector-card-block", "aria-label": "이번 주 결정 카드" },
            h("p", { class: "projector-card-eyebrow" }, `${week}주차 · ${theme} · ${currentPack.title}`),
            h("h3", { class: "projector-card-title" }, card.title),
            h("p", { class: "projector-card-question" }, card.question),
          ),
        ),
      ),
    );

    const onKeydown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeProjector();
        return;
      }
      if (event.key !== "Tab") return;
      const items = Array.from(root.querySelectorAll<HTMLElement>("button:not([disabled])")).filter(
        (item) => !item.hasAttribute("hidden"),
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !root.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    projectorCleanup = () => {
      document.removeEventListener("keydown", onKeydown);
      root.remove();
      projectorElement = null;
      projectorClock = null;
      projectorStep = null;
      projectorTimerButton = null;
      projectorQuestionCount = null;
      projectorQuestionText = null;
      projectorCleanup = null;
      if (document.querySelectorAll("dialog.modal[open]").length === 0) {
        document.documentElement.classList.remove("modal-open");
      }
      if (previous && previous.isConnected) previous.focus({ preventScroll: true });
    };

    projectorElement = root;
    projectorClock = pClock;
    projectorStep = pStep;
    projectorTimerButton = pTimerButton;
    projectorQuestionCount = pQuestionCount;
    projectorQuestionText = pQuestionText;
    document.body.appendChild(root);
    document.documentElement.classList.add("modal-open");
    document.addEventListener("keydown", onKeydown);
    syncProjectorTimer();
    syncProjectorQuestion();
    pTimerButton.focus();
  };

  // 시드 QR 공유
  const initialSeed = game?.seed ?? 4821;
  const initialAlias = game?.className ?? "우리 반";
  const seedInput = h("input", {
    id: "lesson-share-seed",
    type: "number",
    class: "text-input",
    min: "0",
    max: "999999",
    step: "1",
    inputmode: "numeric",
    value: String(initialSeed),
  }) as HTMLInputElement;
  const aliasInput = h("input", {
    id: "lesson-share-name",
    type: "text",
    class: "text-input",
    maxlength: "12",
    value: initialAlias,
    autocomplete: "off",
  }) as HTMLInputElement;
  const shareError = h("p", { class: "form-error", role: "alert", hidden: true });
  const shareStatus = h("p", { class: "share-status", role: "status" });
  const qrSlot = h(
    "div",
    { class: "qr-slot" },
    h("p", { class: "qr-placeholder" }, "QR 코드를 만들면 여기에 나타나요. 친구들이 같은 시드로 시작할 수 있어요."),
  );
  const qrNote = h("p", { class: "field-help" }, "QR 코드는 이 기기 안에서만 만들어요. 링크를 열면 홈의 시드·팩·별칭이 미리 채워져요.");
  const sharedPackId = isBuiltinPackId(game?.packId) ? (game?.packId ?? "core") : "core";
  if (game && !isBuiltinPackId(game.packId)) {
    const note = h("p", { class: "share-note" }, "지금 학급은 사용자 팩을 쓰고 있어요. 사용자 팩은 이 기기에만 있으므로 QR에는 기본 팩으로 연결돼요.");
    qrNote.after(note);
  }

  let lastShareUrl = "";
  const copyButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-ghost btn-sm",
      onClick: async () => {
        if (!lastShareUrl) return;
        try {
          await navigator.clipboard.writeText(lastShareUrl);
          shareStatus.textContent = "링크를 복사했어요.";
        } catch {
          shareStatus.textContent = "복사할 수 없어요. 아래 링크를 길게 눌러 복사해 주세요.";
        }
      },
    },
    "링크 복사",
  ) as HTMLButtonElement;
  copyButton.hidden = true;

  const createQrButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-primary btn-lg",
      onClick: async () => {
        shareError.hidden = true;
        const rawSeed = seedInput.value.trim();
        const seed = Number(rawSeed);
        if (rawSeed === "" || !Number.isInteger(seed) || seed < 0 || seed > 999999) {
          shareError.textContent = "시드는 0에서 999999 사이의 정수를 입력해 주세요.";
          shareError.hidden = false;
          seedInput.focus();
          return;
        }
        const shareUrl = buildSeedShareUrl(`${window.location.origin}${window.location.pathname}`, seed, sharedPackId, aliasInput.value);
        lastShareUrl = shareUrl;
        try {
          const qrModule = await import("qrcode");
          const toDataURL = qrModule.toDataURL ?? qrModule.default?.toDataURL;
          if (!toDataURL) throw new Error("QR 모듈을 찾지 못했습니다.");
          const dataUrl = await toDataURL(shareUrl, { width: 480, margin: 1, color: { dark: "#263a2e", light: "#fffdf8" }, errorCorrectionLevel: "M" });
          const img = h("img", {
            class: "qr-image",
            src: dataUrl,
            width: "220",
            height: "220",
            alt: `시드 ${seed}, ${getPackById(sharedPackId).title} 학급으로 바로 시작하는 QR 코드`,
          });
          qrSlot.replaceChildren(
            h("div", { class: "qr-result" }, img, h("div", { class: "qr-copy" }, h("p", { class: "qr-link-text" }, shareUrl), h("p", { class: "field-help" }, "휴대폰 카메라나 QR 앱으로 열면 이 기기의 홈에서 시드가 미리 채워져요."))),
          );
          copyButton.hidden = false;
          shareStatus.textContent = `시드 ${seed} · ${getPackById(sharedPackId).title} 링크를 만들었어요.`;
        } catch {
          shareError.textContent = "QR 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.";
          shareError.hidden = false;
        }
      },
    },
    h("span", {}, "QR 코드 만들기"),
  );

  const sharePanel = h(
    "section",
    { class: "panel lesson-share-panel", "aria-labelledby": "lesson-share-title" },
    h("p", { class: "eyebrow" }, "같은 학급으로 시작"),
    h("h2", { id: "lesson-share-title", class: "panel-title" }, "시드 QR 코드"),
    h("p", { class: "panel-hint" }, "친구들과 같은 시드로 시작하면 학생 구성과 사건 순서가 같아서 선택의 차이를 비교하기 좋아요."),
    h(
      "div",
      { class: "share-fields" },
      h("div", { class: "field" }, h("label", { for: "lesson-share-seed", class: "field-label" }, "시드"), seedInput),
      h("div", { class: "field" }, h("label", { for: "lesson-share-name", class: "field-label" }, "가상 학급 별칭"), aliasInput),
    ),
    h(
      "p",
      { class: "share-pack-line" },
      h("span", { class: "category-chip" }, `공유 팩: ${getPackById(sharedPackId).title}`),
      h("span", { class: "muted" }, `${packKindLabel(getPackById(sharedPackId))} · ${packDifficultyLabel(getPackById(sharedPackId))}`),
    ),
    shareError,
    h("div", { class: "share-actions" }, createQrButton, copyButton),
    shareStatus,
    qrSlot,
    qrNote,
  );

  // 수업 관찰 메모: 입력할 때마다 이 기기에 자동 저장하고 JSON으로 내려받는다.
  const notesStatus = h(
    "p",
    { class: "field-help lesson-notes-status", role: "status" },
    "입력하면 이 기기에 자동으로 저장돼요. 실제 학생 이름은 적지 마세요.",
  );
  const notesInput = h("textarea", {
    id: "lesson-notes",
    name: "lessonNotes",
    class: "text-input lesson-notes-input",
    rows: "5",
    maxlength: String(NOTES_MAX),
    placeholder: "예: 1모둠은 첫 자리 결정에서 공정함을 가장 고민했고, 조용한 친구가 발표 역할을 맡았을 때 표정이 밝아졌다.",
    "aria-describedby": "lesson-notes-help",
    onInput: (event: Event) => {
      const field = event.currentTarget as HTMLTextAreaElement;
      const saved = saveLessonNotes(field.value);
      notesStatus.textContent = saved
        ? `자동 저장됨 · ${field.value.length}/${NOTES_MAX}자`
        : "저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.";
    },
  }) as HTMLTextAreaElement;
  notesInput.value = loadLessonNotes();
  if (notesInput.value) notesStatus.textContent = `불러온 메모 ${notesInput.value.length}자 · 입력하면 자동으로 저장돼요.`;

  const notesDownloadButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-secondary",
      onClick: () => {
        const now = new Date();
        const filename = `classroom-sim-lesson-notes-${compactDate(now)}.json`;
        downloadJson(filename, {
          app: "classroom-sim-lesson-notes",
          version: 1,
          exportedAt: now.toISOString(),
          notes: notesInput.value,
          className: game?.className ?? null,
          packId: game?.packId ?? null,
          week: game?.week ?? null,
        });
        notesStatus.textContent = `‘${filename}’ 파일로 관찰 메모를 내려받았어요.`;
      },
    },
    iconDownload(),
    h("span", {}, "관찰 메모 내려받기(.json)"),
  );

  const notesPanel = h(
    "section",
    { class: "panel lesson-notes-panel", "aria-labelledby": "lesson-notes-title" },
    h("p", { class: "eyebrow" }, "수업 중 기록"),
    h("h2", { id: "lesson-notes-title", class: "panel-title" }, "수업 관찰 메모"),
    h(
      "p",
      { id: "lesson-notes-help", class: "panel-hint" },
      "수업 중 눈에 띈 장면이나 토론 흐름을 자유롭게 적어 두세요. 파일럿 설문·관찰 체크리스트와 함께 보관할 수 있어요.",
    ),
    notesInput,
    h("div", { class: "lesson-notes-foot" }, notesStatus, notesDownloadButton),
  );

  const projectorButton = h(
    "button",
    { type: "button", class: "btn btn-primary", onClick: () => openProjector() },
    iconProjector(),
    h("span", {}, "프로젝터 모드"),
  );

  const aggregateButton = h(
    "button",
    { type: "button", class: "btn btn-secondary", onClick: () => openClassroomAggregateModal() },
    h("span", {}, "교실 비교(결과 모으기)"),
  );

  const printLink = h(
    "a",
    { href: "#/print-roles", class: "btn btn-secondary" },
    iconPrint(),
    h("span", {}, "역할·질문 카드 인쇄"),
  );

  syncTimerUi();

  // 화면을 떠나면 타이머와 프로젝터 오버레이를 정리한다.
  window.addEventListener(
    "hashchange",
    () => {
      stopTimer();
      closeProjector();
    },
    { once: true },
  );

  rootElement = h(
    "main",
    {
      id: "main",
      class: "page page-lesson",
      tabindex: "-1",
      "data-announcement": "수업 운영 모드. 40분 타이머, 토론 질문 카드, 시드 QR 코드, 프로젝터 모드, 관찰 메모, 역할 카드 인쇄를 사용할 수 있어요.",
    },
    h(
      "div",
      { class: "wrap-wide" },
      h(
        "div",
        { class: "lesson-topbar" },
        h(
          "div",
          {},
          h("p", { class: "eyebrow" }, "교사용 · 수업 진행 도구"),
          h("h1", { class: "page-title" }, "수업 운영 모드"),
          h("p", { class: "page-sub" }, `${pack.title} · ${packDifficultyLabel(pack)} · 40분 수업을 준비하고 진행해요.`),
        ),
        h(
          "div",
          { class: "lesson-topbar-actions" },
          h("a", { href: "#/home", class: "btn btn-ghost" }, iconArrowLeft(), h("span", {}, "홈으로")),
          projectorButton,
          printLink,
          aggregateButton,
        ),
      ),
      h("div", { class: "lesson-grid" }, timerPanel, h("div", { class: "lesson-side" }, questionPanel, sharePanel)),
      notesPanel,
      teacherNotesPanel(game ? game.pendingCardId : "seating-1", Boolean(game)),
    ),
  );
  return rootElement;
}

/** 현재 주 의사결정 카드의 교사용 해설(기본 팩 16장)을 보여 준다. */
function teacherNotesPanel(cardId: string | null, hasGame: boolean): HTMLElement | null {
  const note: TeacherNote | undefined = getTeacherNote(cardId);
  if (!note) return null;
  return h(
    "section",
    { class: "panel teacher-note-panel", "aria-labelledby": "teacher-note-title" },
    h("p", { class: "eyebrow" }, hasGame ? "지금 학급의 다음 결정 · 교사용 해설" : "기본 팩 첫 카드 · 교사용 해설"),
    h("h2", { id: "teacher-note-title", class: "panel-title" }, note.concept),
    h("p", { class: "teacher-note-summary" }, note.summary),
    h(
      "div",
      { class: "teacher-note-grid" },
      h(
        "div",
        {},
        h("h3", {}, "진행 팁"),
        h("ul", { class: "teacher-note-list" }, note.facilitation.map((tip) => h("li", {}, tip))),
      ),
      h("div", { class: "teacher-note-watch" }, h("h3", {}, "살펴볼 관점"), h("p", {}, note.watchFor)),
    ),
  );
}

export { formatClock };
