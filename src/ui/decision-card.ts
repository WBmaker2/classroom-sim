// 월요일 의사결정 카드 화면: 큰 라디오 카드, 선택 전 예상 메모, Enter 제출.

import { store } from "../app/store.ts";
import { CARD_CATEGORY_LABELS } from "../data/content.ts";
import { getDecisionCardForWeek } from "../domain/content.ts";
import { METRIC_KEYS, METRIC_LABEL } from "../domain/metrics.ts";
import { getPackById, getWeekThemeForPack } from "../domain/packs.ts";
import type { PredictedDirection, PredictionMap } from "../domain/types.ts";
import { tagList } from "./components.ts";
import { h, qs, qsa } from "./dom.ts";
import { iconArrowLeft, iconArrowRight } from "./icons.ts";
import { createReadAloudButton } from "./read-aloud.ts";

const DIRECTION_OPTIONS: { value: PredictedDirection; label: string; arrow: string }[] = [
  { value: "up", label: "오름", arrow: "↑" },
  { value: "same", label: "그대로", arrow: "→" },
  { value: "down", label: "내림", arrow: "↓" },
];

export function renderDecision(): HTMLElement {
  const game = store.getGame();
  if (!game) throw new Error("진행 중인 학급이 없습니다.");
  const card = getDecisionCardForWeek(game.week, 0, game.packId);
  const theme = getWeekThemeForPack(getPackById(game.packId), game.week);
  const categoryLabel = CARD_CATEGORY_LABELS[card.category] ?? card.category;

  const errorBox = h("p", { class: "form-error", role: "alert", hidden: true });
  const predictionCount = h("span", { class: "char-count", "aria-hidden": "true" }, `${game.predicted.length}/60`);

  // 지표별 예상(선택): 버튼을 다시 누르면 선택이 풀린다.
  const predictions: PredictionMap = { ...(game.predictedDirections ?? {}) };
  const directionButtons = new Map<string, Map<PredictedDirection, HTMLButtonElement>>();
  const syncDirectionButtons = (metric: string): void => {
    const metricButtons = directionButtons.get(metric);
    if (!metricButtons) return;
    for (const [direction, button] of metricButtons) {
      const active = predictions[metric as keyof PredictionMap] === direction;
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.classList.toggle("is-selected", active);
    }
  };
  const directionGrid = h(
    "div",
    { class: "direction-grid" },
    METRIC_KEYS.map((metric) => {
      const metricButtons = new Map<PredictedDirection, HTMLButtonElement>();
      directionButtons.set(metric, metricButtons);
      const buttons = DIRECTION_OPTIONS.map((option) => {
        const button = h(
          "button",
          {
            type: "button",
            class: `direction-toggle metric-${metric}`,
            "aria-pressed": "false",
            "aria-label": `${METRIC_LABEL[metric]} 예상: ${option.label}`,
            onClick: () => {
              if (predictions[metric] === option.value) delete predictions[metric];
              else predictions[metric] = option.value;
              syncDirectionButtons(metric);
            },
          },
          h("span", { class: "direction-arrow", "aria-hidden": "true" }, option.arrow),
          h("span", { class: "direction-label" }, option.label),
        ) as HTMLButtonElement;
        metricButtons.set(option.value, button);
        return button;
      });
      syncDirectionButtons(metric);
      return h(
        "div",
        { class: "direction-row" },
        h("span", { class: "direction-metric metric-name" }, h("span", { class: `metric-dot metric-${metric}`, "aria-hidden": "true" }), METRIC_LABEL[metric]),
        h("div", { class: "direction-buttons", role: "group", "aria-label": `${METRIC_LABEL[metric]} 예상 방향` }, buttons),
      );
    }),
  );

  const optionCards = card.options.map((option, index) =>
    h(
      "label",
      { class: "option-card", "data-option-id": option.id },
      h("input", {
        type: "radio",
        name: "decision-option",
        value: option.id,
        class: "option-input",
        "aria-describedby": `option-detail-${option.id}`,
      }),
      h(
        "span",
        { class: "option-content" },
        h(
          "span",
          { class: "option-top" },
          h("span", { class: "option-letter", "aria-hidden": "true" }, String.fromCharCode(65 + index)),
          h("span", { class: "option-label" }, option.label),
        ),
        h("span", { id: `option-detail-${option.id}`, class: "option-detail" }, option.detail),
        tagList(option.tags, "tag-list tag-list-tight option-tags"),
      ),
    ),
  );

  const form = h(
    "form",
    { class: "decision-form", novalidate: true },
    h(
      "fieldset",
      { class: "option-fieldset" },
      h(
        "legend",
        { class: "question-legend" },
        h("span", { class: "q-mark", "aria-hidden": "true" }, "Q"),
        h("span", {}, card.question),
      ),
      h("div", { class: "option-list" }, optionCards),
    ),
    errorBox,
    h(
      "fieldset",
      { class: "direction-field" },
      h("legend", { class: "field-label" }, "지표별 예상 ", h("span", { class: "optional" }, "(선택)")),
      h("p", { class: "field-help" }, "각 지표가 오를지 내릴지 골라 보세요. 고른 버튼을 다시 누르면 선택이 풀려요. 적지 않아도 괜찮아요."),
      directionGrid,
    ),
    h(
      "div",
      { class: "prediction-field" },
      h(
        "label",
        { for: "prediction", class: "field-label" },
        "선택 전 예상 한 줄 ",
        h("span", { class: "optional" }, "(선택)"),
      ),
      h("input", {
        id: "prediction",
        name: "prediction",
        type: "text",
        class: "text-input",
        maxlength: "60",
        value: game.predicted,
        placeholder: "예: 공정은 오르고 안전은 조금 내려갈 것 같아요",
        autocomplete: "off",
        "aria-describedby": "prediction-help prediction-count",
      }),
      h(
        "div",
        { class: "prediction-meta" },
        h("p", { id: "prediction-help", class: "field-help" }, "어떤 지표가 오르거나 내려갈지 자유롭게 적어 보세요. 적지 않아도 괜찮아요."),
        h("span", { id: "prediction-count" }, predictionCount),
      ),
    ),
    h(
      "div",
      { class: "decision-actions" },
      h(
        "button",
        { type: "submit", class: "btn btn-primary btn-lg btn-pulse" },
        h("span", {}, "이 선택을 한다"),
        iconArrowRight(),
      ),
      h("a", { href: "#/class", class: "btn btn-ghost" }, iconArrowLeft(), h("span", {}, "교실 배치도로 돌아가기")),
    ),
  );

  const predictionInput = qs<HTMLInputElement>(form, "#prediction")!;
  predictionInput.addEventListener("input", () => {
    predictionCount.textContent = `${predictionInput.value.length}/60`;
  });

  const labels = qsa<HTMLLabelElement>(form, ".option-card");
  const radios = qsa<HTMLInputElement>(form, 'input[name="decision-option"]');
  const clearError = () => {
    errorBox.hidden = true;
    errorBox.textContent = "";
  };
  for (const radio of radios) {
    radio.addEventListener("change", () => {
      for (const label of labels) label.classList.toggle("is-selected", Boolean(qs<HTMLInputElement>(label, "input")?.checked));
      clearError();
    });
  }

  // 라디오에서 Enter를 누르면 폼을 제출한다. (화살표 이동은 네이티브 라디오 동작)
  form.addEventListener("keydown", (event) => {
    const target = event.target;
    if (event.key === "Enter" && target instanceof HTMLInputElement && target.type === "radio") {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearError();
    const checked = radios.find((radio) => radio.checked);
    if (!checked) {
      errorBox.textContent = "선택지를 하나 골라 주세요. 키보드 화살표 키로도 고를 수 있어요.";
      errorBox.hidden = false;
      radios[0]?.focus();
      return;
    }
    store.applyDecision(card.id, checked.value, predictionInput.value, predictions);
    window.location.hash = "#/result";
  });

  return h(
    "main",
    { id: "main", class: "page page-decision", tabindex: "-1" },
    h(
      "div",
      { class: "wrap reading-wrap" },
      h(
        "div",
        { class: "flow-topline" },
        h("a", { href: "#/class", class: "back-link" }, iconArrowLeft(), h("span", {}, "교실 배치도")),
        h("span", { class: "flow-progress" }, `${game.week}주차 · 월요일 · 의사결정`),
      ),
      h(
        "article",
        { class: "decision-card", "aria-labelledby": "decision-title" },
        h(
          "header",
          { class: "decision-head" },
          h("p", { class: "eyebrow" }, `${game.week}주차 · 월요일 · ${categoryLabel} · ${theme}`),
          h("h1", { id: "decision-title", class: "page-title decision-title" }, card.title),
          h("p", { class: "decision-situation" }, card.situation),
          (() => {
            const readButton = createReadAloudButton(
              () => `${card.title}. ${card.situation} 질문. ${card.question} ${card.options.map((option, index) => `${index + 1}번, ${option.label}. ${option.detail}`).join(" ")}`,
              "카드 읽어 주기",
            );
            return readButton ? h("div", { class: "read-aloud-row" }, readButton) : null;
          })(),
        ),
        form,
      ),
    ),
  );
}
