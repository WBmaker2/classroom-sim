// 네 가지 지표의 계산·해석. 단일 합계·등급은 만들지 않는다.

import type { MetricKey, Metrics, StudentState } from "./types.ts";

export const METRIC_KEYS: MetricKey[] = ["participation", "safety", "fairness", "responsibility"];

export const METRIC_LABEL: Record<MetricKey, string> = {
  participation: "참여",
  safety: "안전",
  fairness: "공정",
  responsibility: "책임",
};

export const METRIC_DESCRIPTION: Record<MetricKey, string> = {
  participation: "수업과 학급 활동에 얼마나 함께 나서는가",
  safety: "교실에서 마음 놓고 머물 수 있는가",
  fairness: "기회와 기준이 한쪽으로 치우치지 않는가",
  responsibility: "맡은 일과 공동체의 약속을 지키는가",
};

/** 0에서 먼 쪽으로 .5를 반올림한다. (JS Math.round의 음수 편향을 피한다) */
export function roundHalfAwayFromZero(value: number): number {
  const rounded = Math.sign(value) * Math.round(Math.abs(value));
  return rounded === 0 ? 0 : rounded;
}

export function clampMetric(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = roundHalfAwayFromZero(value);
  return Math.max(0, Math.min(100, rounded));
}

export function makeMetrics(
  participation: number,
  safety: number,
  fairness: number,
  responsibility: number,
): Metrics {
  return { participation, safety, fairness, responsibility };
}

export function cloneMetrics(metrics: Metrics): Metrics {
  return { ...metrics };
}

/** 학생 지표 평균을 반올림해 학급 지표를 만든다. */
export function computeClassMetrics(students: readonly StudentState[]): Metrics {
  if (students.length === 0) return makeMetrics(0, 0, 0, 0);
  const sum: Metrics = makeMetrics(0, 0, 0, 0);
  for (const student of students) {
    for (const key of METRIC_KEYS) sum[key] += student.metrics[key];
  }
  return makeMetrics(
    clampMetric(sum.participation / students.length),
    clampMetric(sum.safety / students.length),
    clampMetric(sum.fairness / students.length),
    clampMetric(sum.responsibility / students.length),
  );
}

export function metricDeltas(before: Metrics, after: Metrics): Metrics {
  return makeMetrics(
    after.participation - before.participation,
    after.safety - before.safety,
    after.fairness - before.fairness,
    after.responsibility - before.responsibility,
  );
}

export function sumAbsDelta(deltas: Metrics): number {
  return METRIC_KEYS.reduce((total, key) => total + Math.abs(deltas[key]), 0);
}

/** 설계 문서의 구간 해석: 70 이상 활발함, 50~69 꾸준함, 50 미만 더 키워 볼 여지. */
export function interpretLevel(value: number): "활발함" | "꾸준함" | "더 키워 볼 여지" {
  if (value >= 70) return "활발함";
  if (value >= 50) return "꾸준함";
  return "더 키워 볼 여지";
}

/** 지표별로 자연스러운 구간 해석 문장. 낮음/나쁨/실패 같은 표현은 쓰지 않는다. */
export function metricReading(metric: MetricKey, value: number): string {
  const level = interpretLevel(value);
  if (level === "활발함") {
    switch (metric) {
      case "participation":
        return "수업과 활동에 먼저 나서는 순간이 많았어요.";
      case "safety":
        return "교실이 든든하고 편안한 곳으로 느껴졌어요.";
      case "fairness":
        return "기회와 기준이 고르게 퍼졌다고 느꼈어요.";
      case "responsibility":
        return "맡은 일을 스스로 챙기는 힘이 단단해졌어요.";
    }
  }
  if (level === "꾸준함") {
    switch (metric) {
      case "participation":
        return "참여가 꾸준히 이어지고 있어요.";
      case "safety":
        return "편안함이 꾸준히 자리 잡고 있어요.";
      case "fairness":
        return "공정함이 꾸준히 지켜지고 있어요.";
      case "responsibility":
        return "책임감이 꾸준히 쌓이고 있어요.";
    }
  }
  switch (metric) {
    case "participation":
      return "함께 나설 기회를 조금 더 넓혀 볼 수 있어요.";
    case "safety":
      return "마음 놓일 순간을 조금 더 만들어 갈 수 있어요.";
    case "fairness":
      return "기회를 나누는 기준을 조금 더 다듬어 볼 수 있어요.";
    case "responsibility":
      return "맡은 일을 나누는 연습을 조금 더 해 볼 수 있어요.";
  }
}

export function metricDirection(delta: number): "up" | "down" | "same" {
  if (delta > 0) return "up";
  if (delta < 0) return "down";
  return "same";
}

/** "공정 62 → 70, 8 올랐어요"처럼 방향·숫자·문장을 함께 만든다. */
export function formatMetricChange(metric: MetricKey, before: number, after: number): string {
  const delta = after - before;
  if (delta === 0) return `${METRIC_LABEL[metric]} ${before} → ${after}, 그대로예요`;
  const changeWord = delta > 0 ? "올랐어요" : "낮아졌어요";
  return `${METRIC_LABEL[metric]} ${before} → ${after}, ${Math.abs(delta)} ${changeWord}`;
}

/** 델타만 짧게: "+3", "-2", "0" */
export function formatDeltaValue(delta: number): string {
  return delta > 0 ? `+${delta}` : String(delta);
}
