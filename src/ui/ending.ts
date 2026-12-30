// 최종 결산 화면: 4지표 해석, 주차별 라인 차트와 수치 표, 우리 반 이야기, 학생 소회, 최종 성찰.

import { store } from "../app/store.ts";
import { DISCLAIMER, FINAL_REFLECTION_QUESTIONS } from "../data/content.ts";
import {
  METRIC_KEYS,
  METRIC_LABEL,
  formatDeltaValue,
  interpretLevel,
} from "../domain/metrics.ts";
import { buildEnding } from "../domain/reflection.ts";
import type { EndingReport, MetricKey, Metrics, Week } from "../domain/types.ts";
import { avatar, tagList } from "./components.ts";
import { h, s } from "./dom.ts";
import { iconArrowRight, iconPrint } from "./icons.ts";

export function metricDash(metric: MetricKey): string | null {
  switch (metric) {
    case "participation":
      return null;
    case "safety":
      return "11 4";
    case "fairness":
      return "2 5";
    case "responsibility":
      return "12 4 2 4";
  }
}

type ChartPoint = { week: Week; value: number };

export function buildLineChart(ending: Pick<EndingReport, "history" | "metrics">, compact = false): SVGSVGElement {
  const width = compact ? 520 : 760;
  const height = compact ? 250 : 300;
  const left = compact ? 40 : 52;
  const right = compact ? 16 : 26;
  const top = 20;
  const bottom = 38;
  const plotW = width - left - right;
  const plotH = height - top - bottom;

  const byWeek = new Map<number, Metrics>();
  for (const item of ending.history) byWeek.set(item.week, item.metrics);

  const xFor = (week: number): number => left + ((week - 1) / 3) * plotW;
  const yFor = (value: number): number => top + (1 - value / 100) * plotH;

  const ariaParts: string[] = [];
  for (const week of [1, 2, 3, 4]) {
    const metrics = byWeek.get(week);
    if (!metrics) continue;
    ariaParts.push(`${week}주차 ${METRIC_KEYS.map((key) => `${METRIC_LABEL[key]} ${metrics[key]}`).join(", ")}`);
  }

  const svg = s(
    "svg",
    {
      class: compact ? "line-chart line-chart-compact" : "line-chart",
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": `주차별 지표 변화 라인 차트. ${ariaParts.join(". ")}`,
    },
  );

  // 가로 눈금 0·25·50·75·100
  for (const tick of [0, 25, 50, 75, 100]) {
    const y = yFor(tick);
    svg.appendChild(s("line", { x1: left, y1: y, x2: width - right, y2: y, class: "chart-grid" }));
    svg.appendChild(s("text", { x: left - 10, y: y + 4, class: "chart-axis-label", "text-anchor": "end" }, tick));
  }
  // 세로 주차 눈금
  for (const week of [1, 2, 3, 4]) {
    const x = xFor(week);
    svg.appendChild(s("line", { x1: x, y1: top, x2: x, y2: top + plotH, class: "chart-grid chart-grid-vertical" }));
    svg.appendChild(s("text", { x, y: height - 12, class: "chart-axis-label", "text-anchor": "middle" }, `${week}주차`));
  }

  for (const metric of METRIC_KEYS) {
    const points: ChartPoint[] = [];
    for (const week of [1, 2, 3, 4] as Week[]) {
      const metrics = byWeek.get(week);
      if (metrics) points.push({ week, value: metrics[metric] });
    }
    if (points.length === 0) continue;
    const path = points
      .map((point, index) => `${index === 0 ? "M" : "L"} ${xFor(point.week).toFixed(1)} ${yFor(point.value).toFixed(1)}`)
      .join(" ");
    const dash = metricDash(metric);
    const lineAttrs: Record<string, unknown> = {
      d: path,
      class: `chart-line line-${metric}`,
      fill: "none",
    };
    if (dash) lineAttrs["stroke-dasharray"] = dash;
    svg.appendChild(s("path", lineAttrs));
    for (const point of points) {
      const circle = s(
        "circle",
        {
          cx: xFor(point.week).toFixed(1),
          cy: yFor(point.value).toFixed(1),
          r: "5",
          class: `chart-point point-${metric}`,
        },
        s("title", {}, `${point.week}주차 ${METRIC_LABEL[metric]} ${point.value}`),
      );
      svg.appendChild(circle);
    }
  }
  return svg as SVGSVGElement;
}

export function buildChartLegend(): HTMLElement {
  return h(
    "ul",
    { class: "chart-legend", "aria-label": "그래프 선 안내" },
    METRIC_KEYS.map((metric) => {
      const dash = metricDash(metric);
      const sample = s(
        "svg",
        { class: "chart-legend-sample", viewBox: "0 0 38 10", width: "38", height: "10", "aria-hidden": "true", focusable: "false" },
        s("line", {
          x1: "2",
          y1: "5",
          x2: "36",
          y2: "5",
          class: `chart-line line-${metric}`,
          ...(dash ? { "stroke-dasharray": dash } : {}),
        }),
      );
      return h("li", {}, sample, h("span", {}, METRIC_LABEL[metric]));
    }),
  );
}

export function buildWeeklyMetricsTable(ending: Pick<EndingReport, "history">): HTMLElement {
  const byWeek = new Map<number, Metrics>();
  for (const item of ending.history) byWeek.set(item.week, item.metrics);
  return h(
    "div",
    { class: "table-wrap" },
    h(
      "table",
      { class: "data-table ending-table" },
      h("caption", {}, "주차별 지표 수치"),
      h(
        "thead",
        {},
        h(
          "tr",
          {},
          h("th", { scope: "col" }, "주차"),
          METRIC_KEYS.map((key) => h("th", { scope: "col" }, METRIC_LABEL[key])),
        ),
      ),
      h(
        "tbody",
        {},
        ([1, 2, 3, 4] as Week[]).map((week) => {
          const metrics = byWeek.get(week);
          return h(
            "tr",
            {},
            h("th", { scope: "row" }, `${week}주차`),
            METRIC_KEYS.map((key) => h("td", {}, metrics ? metrics[key] : "—")),
          );
        }),
      ),
    ),
  );
}

function buildFinalReflectionForm(ending: EndingReport): HTMLElement {
  return h(
    "div",
    { class: "final-reflection-list" },
    FINAL_REFLECTION_QUESTIONS.map((question, index) => {
      const answer = ending.finalReflection[index]?.a ?? "";
      const counter = h("span", { class: "char-count", "aria-hidden": "true" }, `${answer.length}/200`);
      const textarea = h("textarea", {
        id: `final-reflection-${index}`,
        name: `final-reflection-${index}`,
        class: "text-area",
        rows: "3",
        maxlength: "200",
        "aria-describedby": `final-counter-${index}`,
        placeholder: "자유롭게 적어 보세요. 적지 않아도 괜찮아요.",
        onInput: (event: Event) => {
          const value = (event.currentTarget as HTMLTextAreaElement).value;
          counter.textContent = `${value.length}/200`;
          store.updateFinalReflection(index, value);
        },
      }) as HTMLTextAreaElement;
      textarea.value = answer;
      return h(
        "div",
        { class: "final-reflection-item" },
        h("label", { for: `final-reflection-${index}`, class: "final-question" }, h("span", { class: "q-num", "aria-hidden": "true" }, String(index + 1)), h("span", {}, question)),
        textarea,
        h("div", { class: "prediction-meta" }, h("span", { id: `final-counter-${index}`, class: "field-help" }, "선택 사항 · 최대 200자"), counter),
      );
    }),
  );
}

export function renderEnding(): HTMLElement {
  const state = store.getGame();
  if (!state) throw new Error("진행 중인 학급이 없습니다.");
  const ending = buildEnding(state);
  const announcement = `${ending.className} 4주 결산. ${ending.metricReadings.map((reading) => `${reading.label} ${reading.value}`).join(", ")}.`;

  const metricTiles = ending.metricReadings.map((reading) => {
    const delta = reading.value - ending.initialMetrics[reading.metric];
    return h(
      "article",
      { class: `final-metric metric-${reading.metric}` },
      h("div", { class: "final-metric-head" }, h("span", { class: "final-metric-label" }, reading.label), h("span", { class: "final-metric-level" }, interpretLevel(reading.value))),
      h("p", { class: "final-metric-value" }, reading.value),
      h("p", { class: "final-metric-reading" }, reading.reading),
      h("p", { class: "final-metric-delta" }, delta === 0 ? "처음과 같은 자리예요" : `처음 ${ending.initialMetrics[reading.metric]} → 지금 ${reading.value} (${formatDeltaValue(delta)})`),
    );
  });

  const studentCards = ending.studentReflections.map((reflection) =>
    h(
      "li",
      { class: "student-quote" },
      h("div", { class: "student-quote-head" }, avatar(reflection.name), h("strong", {}, reflection.name)),
      h("p", {}, `“${reflection.text}”`),
    ),
  );

  const topTags = tagList(ending.topTags, "tag-list ending-tags");

  const storyPanel = h(
    "section",
    { class: "panel story-panel", "aria-labelledby": "story-title" },
    h("p", { class: "eyebrow" }, "선택 태그로 엮은 4주"),
    h("h2", { id: "story-title", class: "panel-title" }, "우리 반 이야기"),
    h("p", { class: "story-text" }, ending.story),
    topTags,
    h("p", { class: "story-note" }, "정답이나 등급 없이, 우리 반이 실제로 남긴 선택의 결을 이야기로 엮었어요."),
  );

  const chartPanel = h(
    "section",
    { class: "panel chart-panel", "aria-labelledby": "chart-title" },
    h("h2", { id: "chart-title", class: "panel-title" }, "주차별 지표 변화"),
    h("p", { class: "panel-hint" }, "1주차부터 4주차까지 네 지표가 각각 어떻게 움직였는지 살펴보세요."),
    h("div", { class: "chart-frame", tabindex: "0", role: "group", "aria-label": "주차별 지표 변화 그래프 영역" }, buildLineChart(ending)),
    buildChartLegend(),
    buildWeeklyMetricsTable(ending),
  );

  const finalSection = h(
    "section",
    { class: "panel final-reflection-panel", "aria-labelledby": "final-reflection-title" },
    h("p", { class: "eyebrow" }, "4주를 마치며"),
    h("h2", { id: "final-reflection-title", class: "panel-title" }, "최종 성찰"),
    h("p", { class: "reflection-lead" }, "세 가지 질문을 떠올리며 자유롭게 적어 보세요. 적지 않아도 반성 카드는 인쇄할 수 있어요."),
    buildFinalReflectionForm(ending),
  );

  const actions = h(
    "div",
    { class: "ending-actions" },
    h("a", { href: "#/print", class: "btn btn-primary btn-lg btn-pulse" }, iconPrint(), h("span", {}, "반성 카드 인쇄")),
    h(
      "button",
      {
        type: "button",
        class: "btn btn-secondary btn-lg",
        onClick: () => {
          store.startFromRun({ seed: ending.seed, className: ending.className });
          window.location.hash = "#/class";
        },
      },
      h("span", {}, "같은 시드로 다시 운영"),
      iconArrowRight(),
    ),
    h("a", { href: "#/home", class: "btn btn-ghost btn-lg" }, "홈으로"),
  );

  return h(
    "main",
    { id: "main", class: "page page-ending", tabindex: "-1", "data-announcement": announcement },
    h(
      "div",
      { class: "wrap-wide" },
      h(
        "header",
        { class: "ending-hero" },
        h(
          "div",
          {},
          h("p", { class: "eyebrow" }, `4주 결산 · 시드 ${ending.seed} · 가상 학급`),
          h("h1", { class: "page-title ending-title" }, `${ending.className}의 4주 이야기`),
          h("p", { class: "page-sub" }, "네 지표를 따로 살펴보고, 우리 반이 남긴 선택의 이야기와 학생들의 한마디를 읽어 보세요."),
        ),
        h("span", { class: "ending-stamp", "aria-hidden": "true" }, "4주", h("br"), "이야기"),
      ),
      h("section", { class: "ending-metrics", "aria-label": "최종 지표" }, metricTiles),
      h("div", { class: "ending-grid" }, chartPanel, storyPanel),
      h(
        "section",
        { class: "ending-students", "aria-labelledby": "students-title" },
        h("div", { class: "panel-heading-row" }, h("h2", { id: "students-title", class: "section-title" }, "학생들의 한마디"), h("p", { class: "panel-hint" }, "학생마다 초기 지표에서 가장 크게 변한 방향을 바탕으로 만든 소회예요.")),
        h("ul", { class: "student-quote-grid" }, studentCards),
      ),
      finalSection,
      actions,
      h("p", { class: "ending-disclaimer" }, DISCLAIMER),
    ),
  );
}
