// 결과 패널: 월요일 결정 결과, 화~목 사건 카드(관찰/선택), 사건 결과.
// 지표 변화는 색·화살표만이 아니라 숫자와 문장으로 함께 보여 준다.

import { store } from "../app/store.ts";
import { CARD_CATEGORY_LABELS, WEEK_THEMES } from "../data/content.ts";
import {
  getDecisionCardById,
  getEventCardById,
  getEventDayLabel,
  getEventOptionById,
  getWeekDecisionTags,
  resolveEvent,
} from "../domain/content.ts";
import {
  METRIC_KEYS,
  METRIC_LABEL,
  formatMetricChange,
  metricDirection,
} from "../domain/metrics.ts";
import type { DecisionOption, DecisionResult, EventCard, GameState } from "../domain/types.ts";
import { avatar, tagList } from "./components.ts";
import { h, qs, qsa } from "./dom.ts";
import { iconArrowRight } from "./icons.ts";
import { openConfirmDialog } from "./modal.ts";

function changeWord(delta: number): string {
  if (delta > 0) return `${delta} 올랐어요`;
  if (delta < 0) return `${Math.abs(delta)} 낮아졌어요`;
  return "그대로예요";
}

function buildMetricsSection(result: DecisionResult): HTMLElement {
  const summary = METRIC_KEYS.map((key) => formatMetricChange(key, result.before[key], result.after[key])).join(". ");
  return h(
    "section",
    { class: "result-metrics", "aria-label": "지표 변화" },
    h("p", { class: "sr-only", "aria-live": "polite" }, `지표 변화. ${summary}`),
    METRIC_KEYS.map((key) => {
      const before = result.before[key];
      const after = result.after[key];
      const delta = result.deltas[key];
      const direction = metricDirection(delta);
      const arrow = direction === "up" ? "↑" : direction === "down" ? "↓" : "→";
      return h(
        "div",
        { class: `result-metric metric-${key} delta-${direction}` },
        h(
          "div",
          { class: "result-metric-head" },
          h("span", { class: "metric-tile-label" }, METRIC_LABEL[key]),
          h(
            "span",
            { class: `delta-chip delta-${direction} metric-${key}`, "aria-hidden": "true" },
            `${arrow} ${delta > 0 ? `+${delta}` : delta}`,
          ),
        ),
        h(
          "div",
          { class: "result-metric-values", "aria-hidden": "true" },
          h("span", { class: "result-before" }, before),
          h("span", { class: "result-arrow" }, "→"),
          h("strong", { class: "result-after" }, after),
        ),
        h("p", { class: "result-change-text" }, `${before} → ${after} · ${changeWord(delta)}`),
      );
    }),
  );
}

function buildReactionsSection(result: DecisionResult): HTMLElement {
  return h(
    "section",
    { class: "result-section", "aria-labelledby": "reactions-title" },
    h("h2", { id: "reactions-title", class: "result-section-title" }, "학생들의 반응"),
    h(
      "ul",
      { class: "reaction-list" },
      result.reactions.map((reaction) =>
        h(
          "li",
          { class: "reaction" },
          avatar(reaction.name),
          h("div", { class: "reaction-copy" }, h("strong", { class: "reaction-name" }, reaction.name), h("p", { class: "reaction-text" }, reaction.text)),
        ),
      ),
    ),
  );
}

function buildReasonsSection(result: DecisionResult): HTMLElement {
  return h(
    "section",
    { class: "result-section", "aria-labelledby": "reasons-title" },
    h("h2", { id: "reasons-title", class: "result-section-title" }, "왜 이렇게 바뀌었나요?"),
    h(
      "ul",
      { class: "reason-list" },
      result.reasons.map((reason) => h("li", {}, h("span", { class: "reason-dot", "aria-hidden": "true" }), h("span", {}, reason))),
    ),
  );
}

function buildResultBody(result: DecisionResult, options: { prediction?: string }): HTMLElement {
  const hasPrediction = Boolean(options.prediction && options.prediction.trim().length > 0);
  return h(
    "div",
    { class: "result-body" },
    hasPrediction
      ? h(
          "aside",
          { class: "prediction-recall", "aria-label": "선택 전 예상" },
          h("span", { class: "prediction-recall-label" }, "선택 전 예상"),
          h("p", {}, `“${options.prediction}”`),
          h("span", { class: "prediction-recall-hint" }, "실제 변화와 나란히 놓고 살펴보세요."),
        )
      : null,
    buildMetricsSection(result),
    h("div", { class: "result-columns" }, buildReactionsSection(result), buildReasonsSection(result)),
  );
}

function announcementFor(title: string, result: DecisionResult): string {
  const changes = METRIC_KEYS.map((key) => formatMetricChange(key, result.before[key], result.after[key])).join(". ");
  return `${title}. ${changes}.`;
}

function buildRedoButton(): HTMLButtonElement {
  return h(
    "button",
    {
      type: "button",
      class: "btn btn-secondary",
      onClick: async () => {
        const confirmed = await openConfirmDialog({
          title: "이번 주를 다시 시작할까요?",
          message: "이번 주 월요일 결정과 사건 결과가 사라지고, 주 시작 상태로 돌아가요. 지난 주 기록은 그대로 남아요.",
          confirmLabel: "이번 주 다시 하기",
          cancelLabel: "취소",
          danger: true,
        });
        if (!confirmed) return;
        store.redoWeek();
        window.location.hash = "#/decision";
      },
    },
    "이번 주 다시 하기",
  );
}

function renderDecisionResult(state: GameState): HTMLElement {
  const entry = state.lastDecision!;
  const card = getDecisionCardById(entry.cardId)!;
  const option = card.options.find((candidate) => candidate.id === entry.optionId)!;
  const result = entry.result;
  const announcement = announcementFor(`${card.title} 결정 결과`, result);

  return h(
    "main",
    { id: "main", class: "page page-result", tabindex: "-1", "data-announcement": announcement },
    h(
      "div",
      { class: "wrap reading-wrap" },
      h(
        "div",
        { class: "flow-topline" },
        h("span", { class: "flow-progress" }, `${state.week}주차 · 월요일 · 결정 결과`),
        h("span", { class: "flow-next" }, "이어서 화요일 사건 2장이 펼쳐져요"),
      ),
      h(
        "article",
        { class: "result-card", "aria-labelledby": "result-title" },
        h(
          "header",
          { class: "result-head" },
          h("p", { class: "eyebrow" }, `${state.week}주차 · 월요일 · ${WEEK_THEMES[state.week]}`),
          h("h1", { id: "result-title", class: "page-title" }, `${card.title} 결과`),
          h("p", { class: "result-choice" }, h("span", { class: "result-choice-label" }, "선택한 길"), h("strong", {}, option.label)),
        ),
        buildResultBody(result, { prediction: state.predicted }),
        card.reflectionPrompt
          ? h(
              "aside",
              { class: "reflection-callout", "aria-label": "잠깐 생각해 보기" },
              h("span", { class: "reflection-callout-label" }, "잠깐 생각해 보기"),
              h("p", {}, card.reflectionPrompt),
            )
          : null,
        h(
          "div",
          { class: "result-actions" },
          h(
            "button",
            {
              type: "button",
              class: "btn btn-primary btn-lg btn-pulse",
              onClick: () => store.beginEvents(),
            },
            h("span", {}, "화요일 사건 보기"),
            iconArrowRight(),
          ),
          buildRedoButton(),
        ),
      ),
    ),
  );
}

function buildEventOptionFieldset(options: readonly DecisionOption[], question: string): {
  fieldset: HTMLFieldSetElement;
  radios: HTMLInputElement[];
  labels: HTMLLabelElement[];
  errorBox: HTMLElement;
  form: HTMLFormElement;
} {
  const errorBox = h("p", { class: "form-error", role: "alert", hidden: true });
  const labels: HTMLLabelElement[] = [];
  const optionCards = options.map((option, index) => {
    const label = h(
      "label",
      { class: "option-card", "data-option-id": option.id },
      h("input", {
        type: "radio",
        name: "event-option",
        value: option.id,
        class: "option-input",
        "aria-describedby": `event-option-detail-${option.id}`,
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
        h("span", { id: `event-option-detail-${option.id}`, class: "option-detail" }, option.detail),
        tagList(option.tags, "tag-list tag-list-tight option-tags"),
      ),
    );
    labels.push(label);
    return label;
  });
  const fieldset = h(
    "fieldset",
    { class: "option-fieldset" },
    h("legend", { class: "question-legend" }, h("span", { class: "q-mark", "aria-hidden": "true" }, "Q"), h("span", {}, question || "어떻게 할까요?")),
    h("div", { class: "option-list" }, optionCards),
  );
  const form = h("form", { class: "decision-form event-form", novalidate: true }, fieldset, errorBox) as HTMLFormElement;
  const radios = qsa<HTMLInputElement>(form, 'input[name="event-option"]');
  for (const radio of radios) {
    radio.addEventListener("change", () => {
      for (const label of labels) label.classList.toggle("is-selected", Boolean(qs<HTMLInputElement>(label, "input")?.checked));
      errorBox.hidden = true;
    });
  }
  form.addEventListener("keydown", (event) => {
    const target = event.target;
    if (event.key === "Enter" && target instanceof HTMLInputElement && target.type === "radio") {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  return { fieldset, radios, labels, errorBox, form };
}

function renderEventCard(state: GameState): HTMLElement {
  const event = getEventCardById(state.currentEventId ?? "")!;
  const resolved = resolveEvent(event, getWeekDecisionTags(state));
  const dayLabel = getEventDayLabel(state.eventCursor);
  const categoryLabel = CARD_CATEGORY_LABELS[event.category] ?? event.category;
  const totalEvents = state.pendingEventIds.length;
  const isAuto = event.kind === "auto";
  const autoOption = resolved.options[0];

  let body: HTMLElement;
  if (isAuto) {
    body = h(
      "div",
      { class: "event-observe" },
      h(
        "div",
        { class: "event-observe-card" },
        h("span", { class: "event-chip" }, "교실에서 일어난 장면"),
        h("p", { class: "event-observe-text" }, autoOption?.detail ?? "잠시 교실의 장면을 지켜봅니다."),
        autoOption ? tagList(autoOption.tags, "tag-list tag-list-tight") : null,
      ),
      h(
        "div",
        { class: "decision-actions" },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-primary btn-lg btn-pulse",
            onClick: () => store.applyEvent(event.id),
          },
          h("span", {}, "이 장면의 결과 보기"),
          iconArrowRight(),
        ),
      ),
    );
  } else {
    const optionUi = buildEventOptionFieldset(resolved.options, resolved.question ?? event.question ?? "어떻게 할까요?");
    optionUi.form.addEventListener("submit", (submitEvent) => {
      submitEvent.preventDefault();
      optionUi.errorBox.hidden = true;
      const checked = optionUi.radios.find((radio) => radio.checked);
      if (!checked) {
        optionUi.errorBox.textContent = "선택지를 하나 골라 주세요. 키보드 화살표 키로도 고를 수 있어요.";
        optionUi.errorBox.hidden = false;
        optionUi.radios[0]?.focus();
        return;
      }
      store.applyEvent(event.id, checked.value);
    });
    optionUi.form.appendChild(
      h(
        "div",
        { class: "decision-actions" },
        h("button", { type: "submit", class: "btn btn-primary btn-lg btn-pulse" }, h("span", {}, "이렇게 하겠다"), iconArrowRight()),
      ),
    );
    body = optionUi.form;
  }

  return h(
    "main",
    { id: "main", class: "page page-result", tabindex: "-1", "data-announcement": `${dayLabel} 사건, ${event.title}. ${resolved.situation}` },
    h(
      "div",
      { class: "wrap reading-wrap" },
      h(
        "div",
        { class: "flow-topline" },
        h("span", { class: "flow-progress" }, `${state.week}주차 · ${dayLabel} · 사건 ${state.eventCursor + 1} / ${totalEvents}`),
        h("span", { class: "flow-next" }, "사건이 끝나면 금요일 반성으로 이어져요"),
      ),
      h(
        "article",
        { class: "decision-card event-card", "aria-labelledby": "event-title" },
        h(
          "header",
          { class: "decision-head" },
          h("p", { class: "eyebrow" }, `${state.week}주차 · ${dayLabel} · ${categoryLabel} · 사건`),
          h("h1", { id: "event-title", class: "page-title decision-title" }, event.title),
          h("p", { class: "decision-situation" }, resolved.situation),
        ),
        body,
      ),
    ),
  );
}

function renderEventResult(state: GameState): HTMLElement {
  const entry = state.lastEvent!;
  const event = getEventCardById(entry.cardId) as EventCard;
  const option = getEventOptionById(event, entry.optionId, entry.variantTag);
  const result = entry.result;
  const dayLabel = getEventDayLabel(state.eventCursor);
  const totalEvents = state.pendingEventIds.length;
  const hasNextEvent = state.eventCursor + 1 < totalEvents;
  const nextDayLabel = hasNextEvent ? getEventDayLabel(state.eventCursor + 1) : "금요일 반성";
  const announcement = announcementFor(`${event.title} 사건 결과`, result);

  const primaryButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-primary btn-lg btn-pulse",
      onClick: () => store.advanceEvent(),
    },
    h("span", {}, hasNextEvent ? `${nextDayLabel} 사건 보기` : "금요일 반성으로"),
    iconArrowRight(),
  );

  return h(
    "main",
    { id: "main", class: "page page-result", tabindex: "-1", "data-announcement": announcement },
    h(
      "div",
      { class: "wrap reading-wrap" },
      h(
        "div",
        { class: "flow-topline" },
        h("span", { class: "flow-progress" }, `${state.week}주차 · ${dayLabel} · 사건 ${state.eventCursor + 1} / ${totalEvents} 결과`),
        h("span", { class: "flow-next" }, hasNextEvent ? "다음 사건이 기다리고 있어요" : "이제 금요일 반성으로 이어져요"),
      ),
      h(
        "article",
        { class: "result-card", "aria-labelledby": "result-title" },
        h(
          "header",
          { class: "result-head" },
          h("p", { class: "eyebrow" }, `${state.week}주차 · ${dayLabel} · ${WEEK_THEMES[state.week]}`),
          h("h1", { id: "result-title", class: "page-title" }, `${event.title} 결과`),
          h("p", { class: "result-choice" }, h("span", { class: "result-choice-label" }, event.kind === "auto" ? "지켜본 장면" : "선택한 길"), h("strong", {}, option?.label ?? entry.optionId)),
        ),
        buildResultBody(result, {}),
        h("div", { class: "result-actions" }, primaryButton, buildRedoButton()),
      ),
    ),
  );
}

export function renderResult(): HTMLElement {
  const state = store.getGame();
  if (!state) throw new Error("진행 중인 학급이 없습니다.");
  switch (state.phase) {
    case "decisionResult":
      return renderDecisionResult(state);
    case "event":
      return renderEventCard(state);
    case "eventResult":
      return renderEventResult(state);
    default:
      throw new Error("결과 화면을 표시할 수 없는 단계입니다.");
  }
}
