// 이번 주 분기 비교(다시 하기 전 선택 vs 지금 선택) 공통 렌더링.

import { METRIC_KEYS, METRIC_LABEL, formatDeltaValue } from "../domain/metrics.ts";
import type { Metrics } from "../domain/types.ts";
import { h } from "./dom.ts";

export type BranchColumn = {
  tag: string;
  label: string;
  deltas: Metrics;
  endMetrics?: Metrics;
  note?: string;
  current?: boolean;
};

function deltaArrow(value: number): string {
  if (value > 0) return "↑";
  if (value < 0) return "↓";
  return "→";
}

export function renderBranchGrid(title: string, subtitle: string, columns: BranchColumn[], extraClass = ""): HTMLElement {
  return h(
    "section",
    { class: `branch-compare ${extraClass}`.trim(), "aria-label": title },
    h("div", { class: "branch-compare-head" }, h("h2", { class: "result-section-title" }, title), h("p", { class: "branch-compare-sub" }, subtitle)),
    h(
      "div",
      { class: "branch-grid" },
      columns.map((column) =>
        h(
          "div",
          { class: `branch-card${column.current ? " is-current" : ""}` },
          h("span", { class: "branch-tag" }, column.tag),
          h("strong", { class: "branch-label" }, column.label),
          column.note ? h("p", { class: "branch-note" }, column.note) : null,
          h(
            "ul",
            { class: "branch-metrics" },
            METRIC_KEYS.map((key) => {
              const delta = column.deltas[key];
              const direction = delta > 0 ? "up" : delta < 0 ? "down" : "same";
              return h(
                "li",
                { class: `branch-metric metric-${key} delta-${direction}` },
                h("span", { class: "branch-metric-name" }, METRIC_LABEL[key]),
                column.endMetrics ? h("span", { class: "branch-metric-end" }, column.endMetrics[key]) : null,
                h(
                  "span",
                  { class: "branch-metric-delta" },
                  h("span", { "aria-hidden": "true" }, `${deltaArrow(delta)} ${formatDeltaValue(delta)}`),
                  h("span", { class: "sr-only" }, `${METRIC_LABEL[key]} ${delta > 0 ? `${delta} 올랐어요` : delta < 0 ? `${Math.abs(delta)} 낮아졌어요` : "그대로예요"}`),
                ),
              );
            }),
          ),
        ),
      ),
    ),
  );
}
