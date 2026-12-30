// 결과 패널: 월요일 결정 결과, 화~목 사건 카드(관찰/선택), 사건 결과.
// 지표 변화는 색·화살표만이 아니라 숫자와 문장으로 함께 보여 준다.

import { store } from "../app/store.ts";
import { CARD_CATEGORY_LABELS } from "../data/content.ts";
import {
  getDecisionCardById,
  getEventCardById,
  getEventDayLabel,
  getEventOptionById,
  getWeekDecisionTags,
  resolveEvent,
} from "../domain/content.ts";
import { getPackById, getWeekThemeForPack } from "../domain/packs.ts";
import {
  METRIC_KEYS,
  METRIC_LABEL,
  formatMetricChange,
  metricDirection,
} from "../domain/metrics.ts";
import type { DecisionOption, DecisionResult, EventCard, GameState, MetricKey, PredictedDirection } from "../domain/types.ts";
import { renderBranchGrid, type BranchColumn } from "./branch-compare.ts";
import { avatar, metricDeltaChip, tagList } from "./components.ts";
import { h, qs, qsa, type Child } from "./dom.ts";
import { iconArrowRight } from "./icons.ts";
import { openConfirmDialog } from "./modal.ts";
import { createReadAloudButton } from "./read-aloud.ts";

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

const DIRECTION_LABEL: Record<PredictedDirection, string> = { up: "오름", down: "내림", same: "그대로" };
const DIRECTION_ARROW: Record<PredictedDirection, string> = { up: "↑", down: "↓", same: "→" };

function actualDirection(delta: number): PredictedDirection {
  return delta > 0 ? "up" : delta < 0 ? "down" : "same";
}

/** 선택 전 지표별 예상과 실제 변화를 점수 없이 나란히 보여 준다. */
function buildPredictionCompare(state: GameState, result: DecisionResult): HTMLElement | null {
  const predicted = state.predictedDirections ?? {};
  const keys = METRIC_KEYS.filter((key) => predicted[key] !== undefined);
  if (keys.length === 0) return null;
  let hasMismatch = false;
  const items = keys.map((key: MetricKey) => {
    const expected = predicted[key]!;
    const delta = result.deltas[key];
    const actual = actualDirection(delta);
    const matched = expected === actual;
    if (!matched) hasMismatch = true;
    return h(
      "li",
      { class: `prediction-compare-item metric-${key} ${matched ? "is-match" : "is-diff"}` },
      h("span", { class: "prediction-compare-metric" }, METRIC_LABEL[key]),
      h("span", { class: "prediction-chip is-expected" }, h("span", { "aria-hidden": "true" }, DIRECTION_ARROW[expected]), ` 예상 ${DIRECTION_LABEL[expected]}`),
      h(
        "span",
        { class: "prediction-chip is-actual" },
        h("span", { "aria-hidden": "true" }, DIRECTION_ARROW[actual]),
        ` 실제 ${DIRECTION_LABEL[actual]} (${delta > 0 ? `+${delta}` : delta})`,
      ),
      h("span", { class: "prediction-compare-status" }, matched ? "예상과 같았어요" : "예상과 달랐어요"),
    );
  });
  return h(
    "section",
    { class: "prediction-compare", "aria-labelledby": "prediction-compare-title" },
    h("h2", { id: "prediction-compare-title", class: "result-subtitle" }, "예상과 실제"),
    h("p", { class: "prediction-compare-note" }, "점수를 매기는 화면이 아니에요. 생각과 실제가 어떻게 달랐는지 살펴보세요."),
    h("ul", { class: "prediction-compare-list" }, items),
    hasMismatch
      ? h(
          "p",
          { class: "mismatch-followup" },
          h("strong", {}, "예상과 실제가 달랐어요."),
          " 왜 그렇게 예상했는지, 실제로는 무엇이 달랐는지 생각해 보세요.",
        )
      : null,
  );
}

/** 결과 화면에서 '가장 크게 영향을 받은 학생'을 고르고 그 학생의 변화를 살펴본다. */
function buildImpactPicker(state: GameState, result: DecisionResult): HTMLElement {
  const pickedId = (state.impactPicks ?? []).find((pick) => pick.week === state.week)?.studentId ?? null;
  const detail = h("div", { class: "impact-detail", "aria-live": "polite" });
  const buttons = new Map<string, HTMLButtonElement>();

  const renderDetail = (studentId: string): void => {
    const profile = state.profiles.find((item) => item.id === studentId);
    if (!profile) return;
    const change = result.studentChanges.find((item) => item.studentId === studentId);
    const reaction = result.reactions.find((item) => item.studentId === studentId);
    const changed = change ? METRIC_KEYS.filter((key) => change.deltas[key] !== 0) : [];
    detail.replaceChildren(
      h(
        "div",
        { class: "impact-detail-head" },
        avatar(profile.name),
        h("div", {}, h("strong", {}, profile.name), h("span", { class: "muted" }, "이번 선택 이후의 변화")),
      ),
      h(
        "div",
        { class: "impact-detail-changes" },
        changed.length > 0
          ? changed.map((key) => h("span", { class: "impact-change" }, metricDeltaChip(key, change!.deltas[key]), h("span", {}, METRIC_LABEL[key])))
          : h("span", { class: "muted" }, "이 학생의 지표는 크게 변하지 않았어요."),
      ),
      ...(reaction ? [h("p", { class: "impact-detail-quote" }, `“${reaction.text}”`)] : []),
    );
  };

  const pick = (studentId: string): void => {
    store.pickImpactStudent(studentId);
    for (const [id, button] of buttons) {
      const active = id === studentId;
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.classList.toggle("is-selected", active);
    }
    renderDetail(studentId);
  };

  const orderedProfiles = state.seatOrder
    .map((id) => state.profiles.find((profile) => profile.id === id))
    .filter((profile): profile is NonNullable<typeof profile> => Boolean(profile));

  const chips = orderedProfiles.map((profile) => {
    const button = h(
      "button",
      {
        type: "button",
        class: "impact-chip",
        "aria-pressed": "false",
        onClick: () => pick(profile.id),
      },
      avatar(profile.name),
      h("span", {}, profile.name),
    ) as HTMLButtonElement;
    buttons.set(profile.id, button);
    return button;
  });

  if (pickedId) {
    const activeButton = buttons.get(pickedId);
    if (activeButton) {
      activeButton.setAttribute("aria-pressed", "true");
      activeButton.classList.add("is-selected");
    }
    renderDetail(pickedId);
  } else {
    detail.appendChild(h("p", { class: "muted impact-detail-empty" }, "학생을 한 명 고르면 그 학생의 지표 변화와 반응을 여기에 보여 줘요."));
  }

  return h(
    "section",
    { class: "impact-picker", "aria-labelledby": "impact-picker-title" },
    h("h2", { id: "impact-picker-title", class: "result-subtitle" }, "이 선택으로 가장 크게 영향을 받은 학생은?"),
    h("p", { class: "prediction-compare-note" }, "한 명을 골라 그 학생에게 어떤 변화가 있었는지 살펴보세요. (선택)"),
    h("div", { class: "impact-grid", role: "group", "aria-label": "영향을 받은 학생 고르기" }, chips),
    detail,
  );
}

function buildDecisionBranchCompare(state: GameState, result: DecisionResult, currentOptionLabel: string): HTMLElement | null {
  const branches = (state.weekBranches ?? []).filter((branch) => branch.week === state.week && branch.decision).slice(-2);
  if (branches.length === 0) return null;
  const columns: BranchColumn[] = branches.map((branch, index) => ({
    tag: `이전 선택 ${index + 1}${branch.stage !== "decision" ? ` · ${branch.stageLabel}` : ""}`,
    label: branch.decision!.optionLabel,
    deltas: branch.decision!.deltas,
    note: branch.decision!.predicted ? `예상: “${branch.decision!.predicted}”` : undefined,
  }));
  columns.push({ tag: "지금 선택", label: currentOptionLabel, deltas: result.deltas, current: true });
  return renderBranchGrid(
    "이전 선택과 비교",
    "다시 하기 전 선택과 지금 선택의 결정 결과를 나란히 놓고 살펴보세요.",
    columns,
    "result-branch-compare",
  );
}

function buildResultBody(result: DecisionResult, options: { prediction?: string; extra?: Child; bottom?: Child }): HTMLElement {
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
    options.extra,
    buildMetricsSection(result),
    h("div", { class: "result-columns" }, buildReactionsSection(result), buildReasonsSection(result)),
    options.bottom,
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
  const card = getDecisionCardById(entry.cardId, state.packId)!;
  const option = card.options.find((candidate) => candidate.id === entry.optionId)!;
  const result = entry.result;
  const theme = getWeekThemeForPack(getPackById(state.packId), state.week);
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
          h("p", { class: "eyebrow" }, `${state.week}주차 · 월요일 · ${theme}`),
          h("h1", { id: "result-title", class: "page-title" }, `${card.title} 결과`),
          h("p", { class: "result-choice" }, h("span", { class: "result-choice-label" }, "선택한 길"), h("strong", {}, option.label)),
        ),
        buildResultBody(result, {
          prediction: state.predicted,
          extra: [buildPredictionCompare(state, result), buildDecisionBranchCompare(state, result, option.label)],
          bottom: buildImpactPicker(state, result),
        }),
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
  const event = getEventCardById(state.currentEventId ?? "", state.packId)!;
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
          (() => {
            const readButton = createReadAloudButton(
              () => `${event.title}. ${resolved.situation} ${resolved.options.map((option, index) => `${index + 1}번, ${option.label}. ${option.detail}`).join(" ")}`,
              "사건 읽어 주기",
            );
            return readButton ? h("div", { class: "read-aloud-row" }, readButton) : null;
          })(),
        ),
        body,
      ),
    ),
  );
}

function renderEventResult(state: GameState): HTMLElement {
  const entry = state.lastEvent!;
  const event = getEventCardById(entry.cardId, state.packId) as EventCard;
  const option = getEventOptionById(event, entry.optionId, entry.variantTag);
  const result = entry.result;
  const theme = getWeekThemeForPack(getPackById(state.packId), state.week);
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
          h("p", { class: "eyebrow" }, `${state.week}주차 · ${dayLabel} · ${theme}`),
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
