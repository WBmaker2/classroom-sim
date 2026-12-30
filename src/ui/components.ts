// 여러 화면에서 쓰는 작은 UI 조각.

import { h, type Child } from "./dom.ts";
import { METRIC_LABEL, formatDeltaValue } from "../domain/metrics.ts";
import type { MetricKey, Mood } from "../domain/types.ts";

export function avatar(name: string): HTMLElement {
  return h("span", { class: "avatar", "aria-hidden": "true" }, name.trim().slice(0, 1) || "?");
}

export function tagList(tags: readonly string[], className = "tag-list"): HTMLElement | null {
  if (tags.length === 0) return null;
  return h(
    "span",
    { class: className },
    tags.map((tag) => h("span", { class: "tag" }, tag)),
  );
}

export function metricLabel(metric: MetricKey): string {
  return METRIC_LABEL[metric];
}

export function metricDeltaChip(metric: MetricKey, delta: number): HTMLElement {
  const direction = delta > 0 ? "up" : delta < 0 ? "down" : "same";
  const arrow = delta > 0 ? "↑" : delta < 0 ? "↓" : "→";
  const description = delta > 0 ? `${Math.abs(delta)} 올랐어요` : delta < 0 ? `${Math.abs(delta)} 낮아졌어요` : "그대로예요";
  return h(
    "span",
    { class: `delta-chip delta-${direction} metric-${metric}` },
    h("span", { "aria-hidden": "true" }, `${arrow} ${formatDeltaValue(delta)}`),
    h("span", { class: "sr-only" }, `${METRIC_LABEL[metric]} ${description}`),
  );
}

export function metricPill(metric: MetricKey, value: number): HTMLElement {
  return h(
    "span",
    { class: `metric-pill metric-${metric}` },
    h("span", { class: "metric-pill-label" }, METRIC_LABEL[metric]),
    h("strong", { class: "metric-pill-value" }, value),
  );
}

export function moodSentence(mood: Mood): string {
  switch (mood) {
    case "good":
      return "요즘 편안하고 활기차 보여요.";
    case "uneasy":
      return "조금 지쳐 보여서 쉬어 갈 시간이 필요해 보여요.";
    case "quiet":
      return "조용히 자기 시간을 갖고 싶어 보여요.";
    case "ok":
    default:
      return "차분하게 하루를 보내고 있어요.";
  }
}

/** 한국어 받침 유무에 따라 조사를 고른다. (예: 소담+과, 별하+와) */
export function hasBatchim(word: string): boolean {
  const last = word.trim().slice(-1);
  if (!last) return false;
  const code = last.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

export function withParticle(word: string, pair: "와/과" | "은/는" | "이/가" | "을/를"): string {
  const [afterVowel, afterConsonant] = pair.split("/");
  return `${word}${hasBatchim(word) ? afterConsonant : afterVowel}`;
}

export function formatDateKorean(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

export function sectionHeading(eyebrow: string, title: string, id?: string, level: "h1" | "h2" = "h2"): HTMLElement {
  return h(
    "div",
    { class: "section-heading" },
    h("p", { class: "eyebrow" }, eyebrow),
    h(level, { class: level === "h1" ? "page-title" : "section-title", id }, title),
  );
}

export function inlineNote(...children: Child[]): HTMLElement {
  return h("p", { class: "inline-note" }, ...children);
}
