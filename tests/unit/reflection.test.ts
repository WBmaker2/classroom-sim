import { describe, expect, it } from "vitest";
import { CONTENT_PACK } from "../../src/data/content.ts";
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
import { makeMetrics, metricDeltas, METRIC_KEYS } from "../../src/domain/metrics.ts";
import { buildEnding, buildRunSummary, buildWeeklySummary } from "../../src/domain/reflection.ts";
import { FORBIDDEN_WORDS } from "../../src/domain/validate.ts";
import type { GameState } from "../../src/domain/types.ts";

function toWeekSummary(state: GameState, optionIndex = 0): GameState {
  const card = getDecisionCardForWeek(state.week, 0);
  let current = applyDecision(state, card, card.options[optionIndex].id).state;
  current = beginEvents(current);
  while (current.phase === "event") {
    const event = getEventCardById(current.currentEventId!)!;
    const resolved = resolveEvent(event, getWeekDecisionTags(current));
    const opted = event.kind === "auto" ? applyEvent(current, event) : applyEvent(current, event, resolved.options[optionIndex % resolved.options.length].id);
    current = advanceFromEventResult(opted.state);
  }
  return current;
}

function finishGame(seed = 4821): GameState {
  let state = createGame(seed, "우리 반");
  for (let week = 1; week <= 4; week += 1) {
    const summary = toWeekSummary(state, (week - 1) % 2);
    const tags = week % 2 === 1 ? ["공정을 우선함", "학생 의견을 들음"] : ["서로를 배려함"];
    state = completeWeek(summary, { tags, memo: `${week}주차에는 함께 의논했어요.` });
  }
  return state;
}

const ENDING_FORBIDDEN = [...FORBIDDEN_WORDS, "패배", "실패", "낮음", "나쁨", "총점", "합계", "등급", "꼴찌"];

describe("주간 반성 요약", () => {
  it("시작·끝 지표, 델타, 가장 큰 변화, 반응 2개, 사건 2개, 질문을 만든다", () => {
    const start = createGame(4821, "우리 반");
    const summaryState = toWeekSummary(start, 0);
    expect(summaryState.phase).toBe("weekSummary");
    const summary = buildWeeklySummary(summaryState);
    expect(summary.week).toBe(1);
    expect(summary.theme).toBe("우리 반의 첫 규칙");
    expect(summary.startMetrics).toEqual(start.classMetrics);
    expect(summary.endMetrics).toEqual(summaryState.classMetrics);
    expect(summary.deltas).toEqual(metricDeltas(summary.startMetrics, summary.endMetrics));
    const maxAbs = Math.max(...METRIC_KEYS.map((key) => Math.abs(summary.deltas[key])));
    expect(Math.abs(summary.deltas[summary.biggestChange.metric])).toBe(maxAbs);
    expect(summary.biggestChange.changed).toBe(maxAbs > 0);
    expect(summary.reactions).toHaveLength(2);
    expect(summary.events).toHaveLength(2);
    expect(summary.events.every((event) => event.title.length > 0 && event.optionLabel.length > 0)).toBe(true);
    expect(summary.questions).toEqual(CONTENT_PACK.weeklyReflectionQuestions[1]);
    expect(summary.suggestedTags.length).toBe(6);
  });

  it("가장 큰 변화가 같으면 참여→안전→공정→책임 순으로 고른다", () => {
    const base = createGame(4821, "우리 반");
    const startMetrics = makeMetrics(50, 50, 50, 50);
    const endMetrics = makeMetrics(55, 55, 55, 55);
    const snapshot: GameState = { ...structuredClone(base), classMetrics: startMetrics, weekStartSnapshot: null };
    const state: GameState = {
      ...structuredClone(base),
      phase: "weekSummary",
      classMetrics: endMetrics,
      weekStartSnapshot: snapshot,
      lastDecision: null,
      weekEvents: [],
    };
    const summary = buildWeeklySummary(state);
    expect(summary.biggestChange).toEqual({ metric: "participation", delta: 5, changed: true });
    expect(summary.reactions).toEqual([]);
    expect(summary.events).toEqual([]);
  });
});

describe("최종 결산", () => {
  it("지표 4개·주차 history 4개·이야기 4문장·학생 소회 8명·최종 질문 3개를 만든다", () => {
    const finished = finishGame();
    expect(finished.phase).toBe("finished");
    const ending = buildEnding(finished);
    expect(ending.className).toBe("우리 반");
    expect(ending.seed).toBe(4821);
    expect(ending.metrics).toEqual(finished.classMetrics);
    expect(ending.metricReadings).toHaveLength(4);
    expect(ending.metricReadings.map((r) => r.metric)).toEqual(METRIC_KEYS);
    expect(ending.history).toHaveLength(4);
    expect(ending.history.map((h) => h.week)).toEqual([1, 2, 3, 4]);
    expect(ending.storySentences).toHaveLength(4);
    expect(ending.story).toBe(ending.storySentences.join(" "));
    expect(ending.story.length).toBeGreaterThan(80);
    expect(ending.studentReflections).toHaveLength(8);
    expect(ending.studentReflections.map((s) => s.studentId)).toEqual(finished.profiles.map((p) => p.id));
    for (const reflection of ending.studentReflections) {
      const profile = finished.profiles.find((p) => p.id === reflection.studentId)!;
      expect(reflection.name).toBe(profile.name);
      expect(reflection.text.length).toBeGreaterThan(10);
      expect(reflection.text.length).toBeLessThanOrEqual(70);
    }
    expect(ending.finalReflection).toHaveLength(3);
    expect(ending.finalReflection.map((item) => item.q)).toEqual([...CONTENT_PACK.finalReflectionQuestions]);
    expect(ending.choices).toHaveLength(12);
    expect(ending.reflections).toHaveLength(4);
    expect(ending.disclaimer).toContain("평가하지 않");
    expect(ending.topTags.length).toBeGreaterThan(0);
    expect(ending.topTags.length).toBeLessThanOrEqual(6);
  });

  it("이야기·해석·학생 소회에 낙인적이거나 패배를 암시하는 표현이 없다", () => {
    for (const seed of [0, 17, 4821, 999999]) {
      const ending = buildEnding(finishGame(seed));
      const text = [
        ending.story,
        ...ending.metricReadings.map((r) => r.reading),
        ...ending.studentReflections.map((r) => r.text),
      ].join("\n");
      for (const word of ENDING_FORBIDDEN) {
        expect(text, `seed ${seed} 문장에 '${word}'가 있으면 안 됩니다`).not.toContain(word);
      }
      // 단일 점수·등급 표현이 없다.
      expect(text).not.toMatch(/총점|평균 점수|등급|순위|랭킹/);
    }
  });

  it("같은 상태면 같은 결산을 만든다", () => {
    const finished = finishGame();
    expect(buildEnding(finished)).toEqual(buildEnding(finished));
  });

  it("운영 요약에는 날짜·지표·태그·선택 로그·이야기가 들어간다", () => {
    const finished = finishGame();
    const now = new Date("2026-12-30T12:00:00.000Z");
    const summary = buildRunSummary(finished, now);
    expect(summary.seed).toBe(4821);
    expect(summary.className).toBe("우리 반");
    expect(summary.date).toBe("2026-12-30T12:00:00.000Z");
    expect(summary.metrics).toEqual(finished.classMetrics);
    expect(summary.history).toHaveLength(4);
    expect(summary.choices).toHaveLength(12);
    expect(summary.cardIds).toEqual(["seating-1", "grouping-1", "event-3", "assessment-4"]);
    expect(summary.tags.length).toBeGreaterThan(0);
    expect(summary.tags.length).toBeLessThanOrEqual(5);
    expect(summary.story).toBe(buildEnding(finished).story);
    expect(summary.weeklyReflectionCount).toBe(4);
    expect(summary.id).toBe("4821-" + now.getTime());
    expect(buildRunSummary(finished, now)).toEqual(summary);
  });
});
