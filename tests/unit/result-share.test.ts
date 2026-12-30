import { describe, expect, it } from "vitest";
import {
  advanceFromEventResult,
  applyDecision,
  applyEvent,
  beginEvents,
  completeWeek,
} from "../../src/domain/engine.ts";
import {
  createGame,
  getDecisionCardForWeek,
  getEventCardById,
  getWeekDecisionTags,
  resolveEvent,
} from "../../src/domain/content.ts";
import {
  aggregateClassroomResults,
  buildSharedResult,
  decodeResultToken,
  encodeResultToken,
  mergeSharedResults,
  sharedResultSignature,
  sharedResultToRunSummary,
  validateSharedResult,
} from "../../src/domain/result-share.ts";
import type { Metrics, SharedResult } from "../../src/domain/types.ts";

function finishGame(seed = 4821): ReturnType<typeof createGame> {
  let state = createGame(seed, "햇살 반");
  for (let week = 1; week <= 4; week += 1) {
    const card = getDecisionCardForWeek(state.week, 0, state.packId);
    state = applyDecision(state, card, card.options[0].id).state;
    state = beginEvents(state);
    while (state.phase === "event") {
      const event = getEventCardById(state.currentEventId!, state.packId)!;
      const resolved = resolveEvent(event, getWeekDecisionTags(state));
      const applied = applyEvent(state, event, event.kind === "choice" ? resolved.options[0].id : undefined);
      state = advanceFromEventResult(applied.state);
    }
    state = completeWeek(state, { tags: ["공정을 우선함"], memo: `${week}주차 메모` });
  }
  return state;
}

function sampleResult(seed: number, className: string, metrics: [number, number, number, number], optionId = "random"): SharedResult {
  const metric = (a: number, b: number, c: number, d: number): Metrics => ({
    participation: a,
    safety: b,
    fairness: c,
    responsibility: d,
  });
  return {
    kind: "classroom-sim-result",
    version: 1,
    id: `sample-${seed}-${className}`,
    seed,
    packId: "core",
    className,
    date: "2026-12-30T10:00:00.000Z",
    metrics: metric(...metrics),
    initialMetrics: metric(50, 50, 50, 50),
    tags: ["공정", "책임"],
    history: [
      { week: 1, metrics: metric(52, 53, 54, 55) },
      { week: 2, metrics: metric(54, 55, 56, 57) },
      { week: 3, metrics: metric(56, 57, 58, 59) },
      { week: 4, metrics: metric(...metrics) },
    ],
    choices: [
      { week: 1, day: 1, cardId: "seating-1", cardTitle: "첫 자리 배치", optionId, optionLabel: optionId === "random" ? "무작위 추첨으로 정한다" : "친한 친구끼리 앉게 한다", tags: ["공정"] },
      { week: 1, day: 2, cardId: "event-1", cardTitle: "첫 아침 조회", optionId: "observe", optionLabel: "지켜본다", tags: ["관찰"] },
    ],
  };
}

describe("결과 공유 토큰", () => {
  it("완료한 운영을 결과로 만들고 QR 토큰으로 왕복한다", () => {
    const state = finishGame();
    const result = buildSharedResult(state, new Date("2026-12-30T12:00:00.000Z"));
    expect(result.kind).toBe("classroom-sim-result");
    expect(result.className).toBe("햇살 반");
    expect(result.seed).toBe(4821);
    expect(result.choices).toHaveLength(12);
    expect(result.history).toHaveLength(4);
    expect(result.metrics).toEqual(state.classMetrics);

    const token = encodeResultToken(result);
    expect(token.startsWith("CSIM1:")).toBe(true);
    expect(token.length).toBeLessThan(2500);
    expect(decodeResultToken(token)).toEqual(result);
    expect(decodeResultToken(`  ${token}\n`)).toEqual(result);
  });

  it("손상되었거나 다른 형식의 토큰은 거부한다", () => {
    const result = buildSharedResult(finishGame(), new Date("2026-12-30T12:00:00.000Z"));
    const token = encodeResultToken(result);
    expect(decodeResultToken("")).toBeNull();
    expect(decodeResultToken("CSIM1:")).toBeNull();
    expect(decodeResultToken("CSIM1:not-base64!!")).toBeNull();
    expect(decodeResultToken(token.slice(0, Math.floor(token.length * 0.6)))).toBeNull();
    expect(decodeResultToken(`CSIM2:${token.slice(6)}`)).toBeNull();
    expect(decodeResultToken(`CSIM1:${"a".repeat(13000)}`)).toBeNull();
    expect(decodeResultToken(null as unknown as string)).toBeNull();
  });

  it("결과 JSON을 검증·정규화하고 잘못된 파일은 거부한다", () => {
    const valid = sampleResult(7, "검증 반", [60, 61, 62, 63]);
    expect(validateSharedResult(valid)).toEqual(valid);

    const cleaned = validateSharedResult({
      ...valid,
      className: "  나쁜\u0000별칭  ",
      packId: "missing-pack",
      metrics: { ...valid.metrics, safety: 120 },
    });
    expect(cleaned).toBeNull();

    const normalized = validateSharedResult({
      ...valid,
      className: "  나쁜\u0000별칭  ",
      packId: "missing-pack",
      history: "bad",
      initialMetrics: "bad",
      choices: [{ ...valid.choices[0], optionLabel: "가".repeat(120) }, "bad"],
      tags: ["공정", 3, "책임"],
    });
    expect(normalized).not.toBeNull();
    expect(normalized!.className).toBe("나쁜 별칭");
    expect(normalized!.packId).toBe("core");
    expect(normalized!.history).toEqual([]);
    expect(normalized!.choices).toHaveLength(1);
    expect(normalized!.choices[0].optionLabel.length).toBe(80);
    expect(normalized!.tags).toEqual(["공정", "책임"]);
    expect(normalized!.initialMetrics).toEqual(valid.metrics);

    expect(validateSharedResult({ ...valid, kind: "other" })).toBeNull();
    expect(validateSharedResult({ ...valid, version: 2 })).toBeNull();
    expect(validateSharedResult({ ...valid, seed: -1 })).toBeNull();
    expect(validateSharedResult({ ...valid, seed: 1.5 })).toBeNull();
    expect(validateSharedResult({ ...valid, id: "" })).toBeNull();
    expect(validateSharedResult(null)).toBeNull();
  });

  it("같은 결과를 다시 내보내거나 두 번 불러와도 중복으로 셈한다", () => {
    const state = finishGame();
    const first = buildSharedResult(state, new Date("2026-12-30T12:00:00.000Z"));
    const second = buildSharedResult(state, new Date("2026-12-30T12:05:00.000Z"));
    expect(second.id).not.toBe(first.id);
    expect(sharedResultSignature(first)).toBe(sharedResultSignature(second));
    const merged = mergeSharedResults([first], [second, sampleResult(7, "다른 반", [60, 60, 60, 60])]);
    expect(merged.added).toBe(1);
    expect(merged.duplicates).toBe(1);
    expect(merged.results).toHaveLength(2);
  });

  it("결과를 기존 운영 요약 형태로 바꾼다", () => {
    const result = sampleResult(7, "요약 반", [60, 61, 62, 63]);
    const summary = sharedResultToRunSummary(result);
    expect(summary.id).toBe("shared-sample-7-요약 반");
    expect(summary.seed).toBe(7);
    expect(summary.className).toBe("요약 반");
    expect(summary.packId).toBe("core");
    expect(summary.cardIds).toEqual(["seating-1"]);
    expect(summary.story).toBe("");
    expect(summary.studentReflections).toEqual([]);
  });
});

describe("교실 비교 집계", () => {
  it("빈 목록과 한 결과를 안전하게 집계한다", () => {
    const empty = aggregateClassroomResults([]);
    expect(empty.count).toBe(0);
    expect(empty.seeds).toEqual([]);
    expect(empty.metrics.every((item) => item.average === 0)).toBe(true);
    expect(empty.weekly.every((item) => item.metrics === null)).toBe(true);
    expect(empty.cards).toEqual([]);

    const one = aggregateClassroomResults([sampleResult(7, "혼자 반", [60, 61, 62, 63])]);
    expect(one.count).toBe(1);
    expect(one.seeds).toEqual([7]);
    expect(one.metrics.map((item) => item.average)).toEqual([60, 61, 62, 63]);
    expect(one.cards).toHaveLength(2);
    expect(one.cards[0].split).toBe(false);
    expect(one.splitCards).toEqual([]);
  });

  it("지표 평균·범위, 주차별 평균, 선택 분포와 갈린 카드를 계산한다", () => {
    const a = sampleResult(7, "가 반", [60, 60, 60, 60], "random");
    const b = sampleResult(7, "나 반", [70, 72, 74, 76], "friends");
    const c = sampleResult(8, "다 반", [80, 84, 88, 92], "random");
    const result = aggregateClassroomResults([a, b, c, b]);

    expect(result.count).toBe(3);
    expect(result.seeds).toEqual([7, 8]);
    expect(result.packIds).toEqual(["core"]);
    expect(result.metrics).toEqual([
      { metric: "participation", average: 70, min: 60, max: 80 },
      { metric: "safety", average: 72, min: 60, max: 84 },
      { metric: "fairness", average: 74, min: 60, max: 88 },
      { metric: "responsibility", average: 76, min: 60, max: 92 },
    ]);
    expect(result.weekly).toHaveLength(4);
    expect(result.weekly[0].count).toBe(3);
    expect(result.weekly[0].metrics).toEqual({ participation: 52, safety: 53, fairness: 54, responsibility: 55 });
    expect(result.weekly[3].metrics).toEqual({ participation: 70, safety: 72, fairness: 74, responsibility: 76 });

    const seating = result.cards.find((card) => card.cardId === "seating-1")!;
    expect(seating.total).toBe(3);
    expect(seating.split).toBe(true);
    expect(seating.options[0].optionId).toBe("random");
    expect(seating.options[0].count).toBe(2);
    expect(seating.options[0].ratio).toBeCloseTo(0.67, 2);
    expect(seating.options[1].count).toBe(1);
    expect(result.splitCards.map((card) => card.cardId)).toEqual(["seating-1"]);
  });
});
