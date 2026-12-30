import { describe, expect, it } from "vitest";
import {
  METRIC_KEYS,
  clampMetric,
  computeClassMetrics,
  formatMetricChange,
  interpretLevel,
  makeMetrics,
  metricDeltas,
  roundHalfAwayFromZero,
  sumAbsDelta,
} from "../../src/domain/metrics.ts";
import type { StudentState } from "../../src/domain/types.ts";

const students: StudentState[] = [
  { id: "s1", mood: "ok", metrics: { participation: 60, safety: 61, fairness: 62, responsibility: 63 } },
  { id: "s2", mood: "ok", metrics: { participation: 61, safety: 62, fairness: 63, responsibility: 64 } },
  { id: "s3", mood: "ok", metrics: { participation: 62, safety: 63, fairness: 64, responsibility: 65 } },
];

describe("metrics", () => {
  it("지표를 0~100으로 제한한다", () => {
    expect(clampMetric(-12)).toBe(0);
    expect(clampMetric(0)).toBe(0);
    expect(clampMetric(57.4)).toBe(57);
    expect(clampMetric(100)).toBe(100);
    expect(clampMetric(130)).toBe(100);
  });

  it("반올림은 0에서 먼 쪽으로 .5를 처리한다", () => {
    expect(roundHalfAwayFromZero(2.5)).toBe(3);
    expect(roundHalfAwayFromZero(-2.5)).toBe(-3);
    expect(roundHalfAwayFromZero(2.4)).toBe(2);
    expect(roundHalfAwayFromZero(-2.4)).toBe(-2);
    expect(Object.is(roundHalfAwayFromZero(-0.2), 0)).toBe(true);
  });

  it("학급 지표는 학생 평균을 반올림한다", () => {
    // 평균: 61, 62, 63, 64
    expect(computeClassMetrics(students)).toEqual({
      participation: 61,
      safety: 62,
      fairness: 63,
      responsibility: 64,
    });
    const uneven = [
      { id: "s1", mood: "ok" as const, metrics: makeMetrics(60, 60, 60, 60) },
      { id: "s2", mood: "ok" as const, metrics: makeMetrics(61, 61, 61, 61) },
    ];
    expect(computeClassMetrics(uneven).participation).toBe(61); // 60.5 → 61
  });

  it("지표 구간 해석은 70/50 경계를 쓴다", () => {
    expect(interpretLevel(70)).toBe("활발함");
    expect(interpretLevel(69)).toBe("꾸준함");
    expect(interpretLevel(50)).toBe("꾸준함");
    expect(interpretLevel(49)).toBe("더 키워 볼 여지");
  });

  it("지표 변화 문장은 방향과 숫자를 함께 말한다", () => {
    expect(formatMetricChange("fairness", 62, 70)).toBe("공정 62 → 70, 8 올랐어요");
    expect(formatMetricChange("safety", 63, 60)).toBe("안전 63 → 60, 3 낮아졌어요");
    expect(formatMetricChange("responsibility", 61, 61)).toBe("책임 61 → 61, 그대로예요");
  });

  it("델타와 절댓값 합을 계산한다", () => {
    const a = makeMetrics(50, 60, 70, 80);
    const b = makeMetrics(53, 57, 70, 85);
    expect(metricDeltas(a, b)).toEqual({ participation: 3, safety: -3, fairness: 0, responsibility: 5 });
    expect(sumAbsDelta(metricDeltas(a, b))).toBe(11);
    expect(METRIC_KEYS).toEqual(["participation", "safety", "fairness", "responsibility"]);
  });
});
