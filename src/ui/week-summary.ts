// 금요일 주간 반성 화면: 지표 변화 그래프, 가장 큰 변화, 반응 2개, 사건 요약, 성찰 폼.

import { store } from "../app/store.ts";
import { getDecisionCardById } from "../domain/content.ts";
import { formatMetricChange, METRIC_KEYS, METRIC_LABEL } from "../domain/metrics.ts";
import { buildWeeklySummary } from "../domain/reflection.ts";
import type { WeeklySummary } from "../domain/types.ts";
import { renderBranchGrid, type BranchColumn } from "./branch-compare.ts";
import { avatar, metricDeltaChip } from "./components.ts";
import { h, s } from "./dom.ts";
import { iconArrowRight } from "./icons.ts";
import { openConfirmDialog } from "./modal.ts";

function subjectLabel(metric: WeeklySummary["biggestChange"]["metric"]): string {
  switch (metric) {
    case "participation":
      return "참여가";
    case "safety":
      return "안전이";
    case "fairness":
      return "공정이";
    case "responsibility":
      return "책임이";
  }
}

function buildWeekGraph(summary: WeeklySummary): SVGSVGElement {
  const aria = METRIC_KEYS.map((key) => formatMetricChange(key, summary.startMetrics[key], summary.endMetrics[key])).join(". ");
  const graph = s(
    "svg",
    {
      class: "week-graph",
      viewBox: "0 0 560 236",
      role: "img",
      "aria-label": `이번 주 지표 변화 막대 그래프. 시작값에서 끝값으로 변한 정도. ${aria}`,
    },
  );
  METRIC_KEYS.forEach((key, index) => {
    const rowY = 16 + index * 54;
    const start = summary.startMetrics[key];
    const end = summary.endMetrics[key];
    const delta = summary.deltas[key];
    const trackX = 74;
    const trackW = 318;
    const endW = Math.max(4, Math.round((trackW * end) / 100));
    const startX = trackX + (trackW * start) / 100;
    graph.appendChild(s("text", { x: "8", y: rowY + 25, class: `week-graph-label metric-${key}` }, METRIC_LABEL[key]));
    graph.appendChild(s("rect", { x: trackX, y: rowY + 8, width: trackW, height: "24", rx: "12", class: "week-graph-track" }));
    graph.appendChild(s("rect", { x: trackX, y: rowY + 8, width: endW, height: "24", rx: "12", class: `week-graph-fill fill-${key}` }));
    graph.appendChild(s("line", { x1: startX, y1: rowY + 2, x2: startX, y2: rowY + 38, class: "week-graph-tick" }));
    graph.appendChild(s("circle", { cx: startX, cy: rowY + 20, r: "4", class: "week-graph-tick-dot" }));
    graph.appendChild(s("text", { x: "410", y: rowY + 18, class: "week-graph-value" }, `${start} → ${end}`));
    graph.appendChild(s("text", { x: "410", y: rowY + 36, class: `week-graph-delta delta-${delta > 0 ? "up" : delta < 0 ? "down" : "same"}` }, delta === 0 ? "변화 없음" : `${delta > 0 ? "+" : ""}${delta}`));
  });
  // 시작 눈금 안내
  graph.appendChild(s("line", { x1: "74", y1: "232", x2: "92", y2: "232", class: "week-graph-tick" }));
  graph.appendChild(s("text", { x: "98", y: "236", class: "week-graph-legend" }, "세로 눈금 = 이번 주 시작값, 막대 = 금요일 값"));
  return graph as SVGSVGElement;
}

function buildEventSummary(summary: WeeklySummary): HTMLElement {
  if (summary.events.length === 0) {
    return h("p", { class: "muted" }, "이번 주에는 따로 기록된 사건이 없어요.");
  }
  return h(
    "ul",
    { class: "week-event-list" },
    summary.events.map((event) =>
      h(
        "li",
        { class: "week-event" },
        h("div", { class: "week-event-copy" }, h("strong", {}, event.title), h("span", {}, event.optionLabel)),
        h(
          "div",
          { class: "week-event-deltas" },
          METRIC_KEYS.filter((key) => event.deltas[key] !== 0).map((key) => metricDeltaChip(key, event.deltas[key])),
        ),
      ),
    ),
  );
}

export function renderWeekSummary(): HTMLElement {
  const state = store.getGame();
  if (!state) throw new Error("진행 중인 학급이 없습니다.");
  const summary = buildWeeklySummary(state);
  const biggest = summary.biggestChange;
  const biggestSentence = biggest.changed
    ? `${subjectLabel(biggest.metric)} ${Math.abs(biggest.delta)} ${biggest.delta > 0 ? "올랐어요" : "낮아졌어요"}. 이번 주 선택이 가장 크게 남긴 흔적이에요.`
    : "이번 주에는 지표가 크게 흔들리지 않았어요. 작은 변화도 선택의 결과로 남아 있어요.";

  // 이번 주 다시 하기로 버린 도전이 있으면 현재 주간 결과와 나란히 비교한다.
  const currentCard = state.lastDecision ? getDecisionCardById(state.lastDecision.cardId, state.packId) : undefined;
  const currentOption = currentCard?.options.find((option) => option.id === state.lastDecision?.optionId);
  const currentLabel = currentOption?.label ?? "지금 선택";
  const weekBranches = (state.weekBranches ?? []).filter((branch) => branch.week === state.week).slice(-2);
  const branchCompare = weekBranches.length > 0
    ? renderBranchGrid(
        "이번 주 다른 선택과 비교",
        "같은 주를 다르게 운영했을 때 지표가 어떻게 달라졌는지 살펴보세요. 버린 도전은 다시 하기 직전 단계까지의 기록이에요.",
        [
          ...weekBranches.map((branch, index): BranchColumn => ({
            tag: `이전 도전 ${index + 1} · ${branch.stageLabel}`,
            label: branch.decision?.optionLabel ?? "결정 전",
            deltas: branch.deltas,
            endMetrics: branch.endMetrics,
            note: branch.stage === "week" ? "주간 반성까지 마친 뒤 다시 시작했어요." : `${branch.stageLabel}에 다시 시작한 기록이에요.`,
          })),
          { tag: "지금 · 주간 반성", label: currentLabel, deltas: summary.deltas, endMetrics: summary.endMetrics, current: true },
        ],
        "week-branch-compare",
      )
    : null;

  const hintBox = h("p", { class: "tag-hint", role: "status" });
  const existing = state.reflections.find((reflection) => reflection.week === state.week);
  const selectedTags = new Set(existing?.tags ?? []);
  const checkboxInputs = summary.suggestedTags.map((tag) => {
    const input = h("input", {
      type: "checkbox",
      name: "reflection-tag",
      value: tag,
      checked: selectedTags.has(tag),
    }) as HTMLInputElement;
    input.addEventListener("change", () => {
      const checked = checkboxInputs.filter((item) => item.checked);
      if (checked.length > 2) {
        input.checked = false;
        hintBox.textContent = "태그는 최대 2개까지 고를 수 있어요.";
      } else {
        hintBox.textContent = "";
      }
    });
    return input;
  });
  const tagFieldset = h(
    "fieldset",
    { class: "tag-fieldset" },
    h("legend", { class: "field-label" }, "이번 주 선택을 가장 잘 설명하는 말 ", h("span", { class: "optional" }, "(최대 2개)")),
    h(
      "div",
      { class: "tag-check-list" },
      summary.suggestedTags.map((tag, index) =>
        h("label", { class: "tag-check" }, checkboxInputs[index], h("span", {}, tag)),
      ),
    ),
    hintBox,
  );

  const memoInput = h("input", {
    id: "week-memo",
    name: "weekMemo",
    type: "text",
    class: "text-input",
    maxlength: "100",
    value: existing?.memo ?? "",
    placeholder: "예: 다음 주에는 조용한 친구에게도 먼저 물어봐야겠다.",
    autocomplete: "off",
    "aria-describedby": "week-memo-help",
  }) as HTMLInputElement;
  const memoCount = h("span", { class: "char-count", "aria-hidden": "true" }, `${memoInput.value.length}/100`);
  memoInput.addEventListener("input", () => {
    memoCount.textContent = `${memoInput.value.length}/100`;
  });

  const nextLabel = state.week < 4 ? `이번 주를 마치고 ${state.week + 1}주차로` : "4주를 마치고 결산 보기";
  const form = h(
    "form",
    {
      class: "reflection-form",
      novalidate: true,
      onSubmit: (event: Event) => {
        event.preventDefault();
        const tags = checkboxInputs.filter((input) => input.checked).map((input) => input.value).slice(0, 2);
        const memo = memoInput.value;
        const nextHash = state.week < 4 ? "#/class" : "#/ending";
        store.completeWeek({ tags, memo });
        window.location.hash = nextHash;
      },
    },
    h("h2", { id: "reflection-title", class: "panel-title" }, "이번 주 성찰"),
    h("p", { class: "reflection-lead" }, "질문을 떠올리며 태그를 고르고, 한 줄 메모를 남겨 보세요. 둘 다 적지 않아도 괜찮아요."),
    h(
      "ol",
      { class: "reflection-questions" },
      summary.questions.map((question) => h("li", {}, question)),
    ),
    tagFieldset,
    h(
      "div",
      { class: "field" },
      h("label", { for: "week-memo", class: "field-label" }, "이번 주 한 줄 메모 ", h("span", { class: "optional" }, "(선택)")),
      memoInput,
      h("div", { class: "prediction-meta" }, h("p", { id: "week-memo-help", class: "field-help" }, "적지 않아도 다음 주로 넘어갈 수 있어요."), memoCount),
    ),
    h(
      "div",
      { class: "reflection-actions" },
      h("button", { type: "submit", class: "btn btn-primary btn-lg btn-pulse btn-full" }, h("span", {}, nextLabel), iconArrowRight()),
      h(
        "button",
        {
          type: "button",
          class: "btn btn-ghost",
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
      ),
    ),
  );

  const graphAria = METRIC_KEYS.map((key) => formatMetricChange(key, summary.startMetrics[key], summary.endMetrics[key])).join(". ");
  const impactReaction =
    summary.impactPick && state.lastDecision?.cardId === summary.impactPick.cardId
      ? state.lastDecision.result.reactions.find((reaction) => reaction.studentId === summary.impactPick!.studentId)
      : undefined;
  const impactCallout = summary.impactPick
    ? h(
        "div",
        { class: "impact-week-callout" },
        h("span", { class: "impact-week-label" }, "이번 주 가장 크게 영향을 받은 학생"),
        h(
          "p",
          { class: "impact-week-copy" },
          avatar(summary.impactPick.name),
          h("strong", {}, summary.impactPick.name),
          impactReaction ? h("span", { class: "impact-week-quote" }, `“${impactReaction.text}”`) : null,
        ),
      )
    : null;

  return h(
    "main",
    {
      id: "main",
      class: "page page-week",
      tabindex: "-1",
      "data-announcement": `${state.week}주차 주간 반성. ${biggestSentence}`,
    },
    h(
      "div",
      { class: "wrap-wide" },
      h(
        "div",
        { class: "week-topbar" },
        h(
          "div",
          {},
          h("p", { class: "eyebrow" }, `${state.week}주차 · 금요일 · ${summary.theme}`),
          h("h1", { class: "page-title" }, `${state.week}주차를 돌아보며`),
          h("p", { class: "page-sub" }, "이번 주 우리 반의 변화를 살펴보고, 다음 주에 이어 갈 생각을 남겨요."),
        ),
        h("span", { class: "seed-badge" }, `시드 ${state.seed}`),
      ),
      h(
        "div",
        { class: "week-grid" },
        h(
          "div",
          { class: "week-main" },
          h(
            "section",
            { class: "panel week-graph-panel", "aria-labelledby": "week-graph-title" },
            h("h2", { id: "week-graph-title", class: "panel-title" }, "이번 주 지표 변화"),
            h("p", { class: "panel-hint" }, "시작값에서 금요일 값까지 어떻게 움직였는지 살펴보세요."),
            h("div", { class: "week-graph-scroll", tabindex: "0", role: "group", "aria-label": "이번 주 지표 변화 그래프 영역" }, buildWeekGraph(summary)),
            h(
              "div",
              { class: "biggest-change" },
              h("span", { class: "biggest-change-label" }, "이번 주 가장 큰 변화"),
              h("p", {}, biggestSentence),
            ),
            impactCallout,
          ),
          branchCompare,
          h(
            "div",
            { class: "week-two-col" },
            h(
              "section",
              { class: "panel", "aria-labelledby": "week-reactions-title" },
              h("h2", { id: "week-reactions-title", class: "panel-title" }, "기억에 남는 반응"),
              summary.reactions.length > 0
                ? h(
                    "ul",
                    { class: "reaction-list reaction-list-tight" },
                    summary.reactions.map((reaction) =>
                      h(
                        "li",
                        { class: "reaction" },
                        avatar(reaction.name),
                        h("div", { class: "reaction-copy" }, h("strong", { class: "reaction-name" }, reaction.name), h("p", { class: "reaction-text" }, reaction.text)),
                      ),
                    ),
                  )
                : h("p", { class: "muted" }, "이번 주에는 기록된 반응이 없어요."),
            ),
            h(
              "section",
              { class: "panel", "aria-labelledby": "week-events-title" },
              h("h2", { id: "week-events-title", class: "panel-title" }, "화~목에 있었던 일"),
              buildEventSummary(summary),
            ),
          ),
        ),
        h(
          "aside",
          { class: "panel reflection-panel", "aria-labelledby": "reflection-title" },
          form,
        ),
      ),
      h("p", { class: "sr-only" }, graphAria),
    ),
  );
}
