// 수업 운영 모드: 40분 타이머, 토론 질문 덱, 시드 QR 코드, 역할·질문 카드 인쇄 링크.

import { store } from "../app/store.ts";
import { getTeacherNote, type TeacherNote } from "../data/teacher-notes.ts";
import { getPackById, isBuiltinPackId, packDifficultyLabel, packKindLabel } from "../domain/packs.ts";
import { buildSeedShareUrl } from "../domain/share.ts";
import { CLASS_GUIDE_FLOW, DISCUSSION_QUESTIONS } from "./guide.ts";
import { h } from "./dom.ts";
import { iconArrowLeft, iconPrint, iconRefresh } from "./icons.ts";

const TOTAL_SECONDS = 40 * 60;
const STEP_STARTS = [0, 5 * 60, 20 * 60, 30 * 60, 38 * 60];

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

export function renderLessonMode(): HTMLElement {
  const game = store.getGame();
  const pack = getPackById(game?.packId);
  let remaining = TOTAL_SECONDS;
  let running = false;
  let timerId: number | null = null;
  let lastTick = 0;
  let activeStep = -1;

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
          // 화면을 떠난 뒤에는 인터벌이 저절로 정리된다.
          if (!document.querySelector(".page-lesson")) {
            stopTimer();
            return;
          }
          applyElapsed();
        }, 250);
        syncTimerUi();
      },
    },
    h("span", {}, "타이머 시작"),
  ) as HTMLButtonElement;

  const resetButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-secondary btn-lg",
      onClick: () => {
        stopTimer();
        remaining = TOTAL_SECONDS;
        activeStep = -1;
        timerHint.textContent = "타이머를 40분으로 되돌렸어요.";
        syncTimerUi();
      },
    },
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
  let questionIndex = 0;
  const questionCount = h("span", { class: "question-count" }, `질문 1 / ${DISCUSSION_QUESTIONS.length}`);
  const questionText = h("p", { class: "question-text", "aria-live": "polite" }, DISCUSSION_QUESTIONS[0]);
  const syncQuestion = (): void => {
    questionCount.textContent = `질문 ${questionIndex + 1} / ${DISCUSSION_QUESTIONS.length}`;
    questionText.textContent = DISCUSSION_QUESTIONS[questionIndex];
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

  const questionPanel = h(
    "section",
    { class: "panel lesson-question-panel", "aria-labelledby": "lesson-question-title" },
    h("p", { class: "eyebrow" }, "모둠 토론"),
    h("h2", { id: "lesson-question-title", class: "panel-title" }, "토론 질문 카드"),
    h("p", { class: "panel-hint" }, "한 장씩 넘기며 모둠 토론에 활용하세요. 질문 카드는 인쇄해서 책상 위에 놓아도 좋아요."),
    h(
      "div",
      { class: "question-deck" },
      questionCount,
      questionText,
      h("div", { class: "question-controls" }, prevQuestion, nextQuestion),
    ),
  );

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

  const printLink = h(
    "a",
    { href: "#/print-roles", class: "btn btn-secondary" },
    iconPrint(),
    h("span", {}, "역할·질문 카드 인쇄"),
  );

  syncTimerUi();

  return h(
    "main",
    {
      id: "main",
      class: "page page-lesson",
      tabindex: "-1",
      "data-announcement": "수업 운영 모드. 40분 타이머, 토론 질문 카드, 시드 QR 코드, 역할 카드 인쇄를 사용할 수 있어요.",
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
        h("div", { class: "lesson-topbar-actions" }, h("a", { href: "#/home", class: "btn btn-ghost" }, iconArrowLeft(), h("span", {}, "홈으로")), printLink),
      ),
      h("div", { class: "lesson-grid" }, timerPanel, h("div", { class: "lesson-side" }, questionPanel, sharePanel)),
      teacherNotesPanel(game ? game.pendingCardId : "seating-1", Boolean(game)),
    ),
  );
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
