import { describe, expect, it } from "vitest";
import { CONTENT_PACK } from "../../src/data/content.ts";
import {
  applyDecision,
  applyEvent,
  advanceFromEventResult,
  beginEvents,
  completeWeek,
  computeClassMetrics,
  redoWeek,
} from "../../src/domain/engine.ts";
import {
  createGame,
  getDecisionCardById,
  getDecisionCardForWeek,
  getEventCardById,
  getWeekDecisionTags,
  getWeekEventOrder,
  resolveEvent,
} from "../../src/domain/content.ts";
import { METRIC_KEYS, makeMetrics } from "../../src/domain/metrics.ts";
import type { DecisionCard, DecisionOption, EffectRule, GameState } from "../../src/domain/types.ts";

function freshGame(seed = 4821): GameState {
  return createGame(seed, "우리 반");
}

/** 민감도 보정을 1로 만들어 정확한 델타를 검증하기 위한 도우미. */
function neutralSensitivity(state: GameState): GameState {
  const copy = structuredClone(state);
  for (const profile of copy.profiles) profile.sensitivity = {};
  return copy;
}

function rule(metric: EffectRule["metric"], base: number, extra: Partial<EffectRule> = {}): EffectRule {
  return { metric, base, reason: `${metric} ${base > 0 ? "상승" : "하강"} 이유`, ...extra };
}

function testOption(overrides: Partial<DecisionOption> = {}): DecisionOption {
  return {
    id: "opt-a",
    label: "테스트 선택",
    detail: "테스트 선택지 설명",
    tags: ["테스트"],
    effects: [rule("fairness", 4, { appliesTo: "all" })],
    studentReactions: [
      { studentId: "s1", text: "첫 번째 반응이에요." },
      { studentId: "s2", text: "두 번째 반응이에요." },
    ],
    ...overrides,
  };
}

function testCard(overrides: Partial<DecisionCard> = {}, optionOverrides: Partial<DecisionOption> = {}): DecisionCard {
  return {
    id: "test-card",
    week: 1,
    category: "rules",
    title: "테스트 카드",
    situation: "테스트용 상황 설명입니다.",
    question: "어떻게 할까요?",
    options: [testOption(optionOverrides)],
    ...overrides,
  };
}

function preparedState(seed = 4821): GameState {
  const state = neutralSensitivity(freshGame(seed));
  state.pendingCardId = "test-card";
  return state;
}

function playOneWeek(state: GameState, memo = "이번 주 메모"): GameState {
  const card = getDecisionCardForWeek(state.week, 0);
  const option = card.options[0];
  let current = applyDecision(state, card, option.id).state;
  current = beginEvents(current);
  while (current.phase === "event") {
    const event = getEventCardById(current.currentEventId!)!;
    const resolved = resolveEvent(event, getWeekDecisionTags(current));
    const opted = event.kind === "auto" ? applyEvent(current, event) : applyEvent(current, event, resolved.options[0].id);
    current = advanceFromEventResult(opted.state);
  }
  if (current.phase !== "weekSummary") throw new Error(`예상치 못한 단계: ${current.phase}`);
  const completed = completeWeek(current, { tags: ["공정을 우선함"], memo });
  return completed;
}

describe("의사결정 엔진", () => {
  it("기본 효과·조건(noteIncludes, studentId, relation)을 적용한다", () => {
    const state = preparedState();
    const card = testCard({}, {
      effects: [
        rule("participation", 4, { appliesTo: "all" }),
        rule("safety", -2, { per: { noteIncludes: "긴장" } }),
        rule("fairness", 2, { per: { studentId: "s2" } }),
        rule("responsibility", 1, { per: { relation: "close" } }),
      ],
    });
    const before = structuredClone(state);
    const { state: next, result } = applyDecision(state, card, "opt-a");

    const s1 = next.students.find((s) => s.id === "s1")!;
    const s2 = next.students.find((s) => s.id === "s2")!;
    const s3 = next.students.find((s) => s.id === "s3")!;
    expect(s1.metrics.participation - before.students.find((s) => s.id === "s1")!.metrics.participation).toBe(4);
    expect(s1.metrics.safety - before.students.find((s) => s.id === "s1")!.metrics.safety).toBe(-2);
    expect(s2.metrics.fairness - before.students.find((s) => s.id === "s2")!.metrics.fairness).toBe(2);
    expect(s3.metrics.fairness - before.students.find((s) => s.id === "s3")!.metrics.fairness).toBe(0);
    for (const student of next.students) {
      const prev = before.students.find((s) => s.id === student.id)!;
      expect(student.metrics.participation - prev.metrics.participation).toBe(4);
      expect(student.metrics.responsibility - prev.metrics.responsibility).toBe(1);
    }
    expect(next.phase).toBe("decisionResult");
    expect(result.before).toEqual(before.classMetrics);
    expect(result.after).toEqual(computeClassMetrics(next.students));
    expect(next.classMetrics).toEqual(result.after);
    expect(result.completedWeek).toBe(false);
    expect(result.reactions.length).toBeGreaterThanOrEqual(2);
    expect(result.reactions.length).toBeLessThanOrEqual(3);
    expect(result.reasons.length).toBeGreaterThanOrEqual(2);
    expect(result.reasons.length).toBeLessThanOrEqual(3);
    // 원본 상태는 바뀌지 않는다.
    expect(state).toEqual(before);
  });

  it("민감도 곱과 음수 반올림, 0~100 클램프를 적용한다", () => {
    const state = neutralSensitivity(freshGame());
    state.pendingCardId = "test-card";
    const s1Profile = state.profiles.find((p) => p.id === "s1")!;
    s1Profile.sensitivity = { participation: 1.25, safety: 1.25, fairness: 1.25 };
    const s1 = state.students.find((s) => s.id === "s1")!;
    s1.metrics.participation = 98;
    s1.metrics.safety = 1;
    s1.metrics.fairness = 50;
    state.classMetrics = computeClassMetrics(state.students);

    const card = testCard({}, {
      effects: [
        rule("participation", 5, { appliesTo: "all" }),
        rule("safety", -3, { appliesTo: "all" }),
        rule("fairness", 3, { appliesTo: "all" }),
      ],
    });
    const { state: next } = applyDecision(state, card, "opt-a");
    const updated = next.students.find((s) => s.id === "s1")!;
    expect(updated.metrics.participation).toBe(100); // 98 + 6.25 → 104.25 → 100
    expect(updated.metrics.safety).toBe(0); // 1 - 3.75 = -2.75 → 0
    expect(updated.metrics.fairness).toBe(54); // 50 + 3.75 → 53.75 → 54
    for (const student of next.students) {
      for (const key of METRIC_KEYS) {
        expect(student.metrics[key]).toBeGreaterThanOrEqual(0);
        expect(student.metrics[key]).toBeLessThanOrEqual(100);
      }
    }
  });

  it("appliesTo selected는 focusStudentIds에만 적용한다", () => {
    const state = preparedState();
    const card = testCard({ focusStudentIds: ["s3", "s4"] }, {
      effects: [
        rule("safety", 5, { appliesTo: "selected" }),
        rule("fairness", 1, { appliesTo: "all" }),
      ],
    });
    const before = structuredClone(state);
    const { state: next } = applyDecision(state, card, "opt-a");
    for (const student of next.students) {
      const prev = before.students.find((s) => s.id === student.id)!;
      const expectedSafety = ["s3", "s4"].includes(student.id) ? 5 : 0;
      expect(student.metrics.safety - prev.metrics.safety).toBe(expectedSafety);
      expect(student.metrics.fairness - prev.metrics.fairness).toBe(1);
    }
  });

  it("가까운 관계 친구가 같은 모둠이면 참여 +2, 어색한 관계가 같은 모둠이면 안전 -2", () => {
    // 1) 친구끼리 모둠: 모든 가까운 관계 쌍이 같은 열 → 각 학생 참여 +2 (기본 +1과 합쳐 +3)
    const state = neutralSensitivity(freshGame());
    state.pendingCardId = "test-card";
    const friendsCard = testCard({ relationSensitive: true }, {
      id: "friends",
      groupingPlan: "friends",
      effects: [rule("participation", 1, { appliesTo: "all" })],
    });
    const before = structuredClone(state);
    const { state: friendNext, result: friendResult } = applyDecision(state, friendsCard, "friends");
    for (const profile of friendNext.profiles) {
      const close = profile.relation.find((r) => r.kind === "close")!;
      expect(friendNext.groups[profile.id]).toBe(friendNext.groups[close.studentId]);
    }
    const s1Before = before.students.find((s) => s.id === "s1")!;
    const s1After = friendNext.students.find((s) => s.id === "s1")!;
    expect(s1After.metrics.participation - s1Before.metrics.participation).toBe(3);
    expect(friendResult.reasons.some((reason) => reason.includes("가까운 친구"))).toBe(true);

    // 2) 어색한 관계 쌍을 같은 모둠으로 강제로 배치 → 두 학생 안전 -2
    const awkwardState = neutralSensitivity(freshGame());
    awkwardState.pendingCardId = "test-card";
    const awkwardPairs = awkwardState.profiles
      .map((p) => ({ a: p.id, b: p.relation.find((r) => r.kind === "awkward")?.studentId }))
      .filter((pair): pair is { a: string; b: string } => Boolean(pair.b) && pair.a < pair.b!);
    expect(awkwardPairs.length).toBe(2);
    const [pair] = awkwardPairs;
    // 어색한 쌍만 같은 모둠이 되도록 그룹을 직접 조정한다.
    awkwardState.groups = {};
    awkwardState.profiles.forEach((p, index) => {
      awkwardState.groups[p.id] = index % 4;
    });
    awkwardState.groups[pair.a] = 0;
    awkwardState.groups[pair.b] = 0;
    const awkwardCard = testCard({ relationSensitive: true }, {
      id: "awkward-opt",
      effects: [rule("responsibility", 1, { appliesTo: "all" })],
    });
    const awkwardBefore = structuredClone(awkwardState);
    const { state: awkwardNext, result: awkwardResult } = applyDecision(awkwardState, awkwardCard, "awkward-opt");
    for (const id of [pair.a, pair.b]) {
      const prev = awkwardBefore.students.find((s) => s.id === id)!;
      const after = awkwardNext.students.find((s) => s.id === id)!;
      expect(after.metrics.safety - prev.metrics.safety).toBe(-2);
    }
    expect(awkwardResult.reasons.some((reason) => reason.includes("어색한 친구"))).toBe(true);
  });

  it("seatingPlan/groupingPlan이 좌석과 모둠을 바꾼다", () => {
    const base = preparedState();
    const friends = applyDecision(
      base,
      testCard({}, { id: "friends", groupingPlan: "friends" }),
      "friends",
    ).state;
    for (const profile of friends.profiles) {
      const close = profile.relation.find((r) => r.kind === "close")!;
      expect(friends.groups[profile.id]).toBe(friends.groups[close.studentId]);
    }

    const mixed = applyDecision(
      base,
      testCard({}, { id: "mixed", groupingPlan: "mixed" }),
      "mixed",
    ).state;
    for (const profile of mixed.profiles) {
      const close = profile.relation.find((r) => r.kind === "close")!;
      expect(mixed.groups[profile.id]).not.toBe(mixed.groups[close.studentId]);
    }

    const quiet = applyDecision(
      base,
      testCard({}, { id: "quiet", seatingPlan: "quiet" }),
      "quiet",
    ).state;
    const quietIds = quiet.profiles
      .filter((p) => ["조용", "긴장", "소음"].some((marker) => p.note.includes(marker)))
      .map((p) => p.id);
    expect(quietIds.length).toBe(4);
    expect(new Set(quietIds.map((id) => quiet.groups[id])).size).toBe(4);

    for (const state of [friends, mixed, quiet]) {
      expect(state.seatOrder).toHaveLength(8);
      expect(new Set(state.seatOrder).size).toBe(8);
      for (let col = 0; col < 4; col += 1) {
        expect(state.groups[state.seatOrder[col]]).toBe(col);
        expect(state.groups[state.seatOrder[col + 4]]).toBe(col);
      }
    }
  });

  it("같은 입력은 같은 결과를 만들고, 잘못된 입력은 오류를 낸다", () => {
    const state = freshGame();
    const card = getDecisionCardForWeek(1, 0);
    const a = applyDecision(state, card, card.options[0].id);
    const b = applyDecision(state, card, card.options[0].id);
    expect(a).toEqual(b);

    expect(() => applyDecision(state, card, "no-such-option")).toThrow(/선택지/);
    expect(() => applyDecision({ ...state, phase: "weekSummary" }, card, card.options[0].id)).toThrow();
    expect(() => applyDecision(state, getDecisionCardForWeek(2, 0), getDecisionCardForWeek(2, 0).options[0].id)).toThrow();

    const applied = a.state;
    expect(applied.choiceLog).toEqual([{ week: 1, cardId: card.id, optionId: card.options[0].id, day: 1 }]);
    expect(applied.pendingEventIds).toEqual(getWeekEventOrder(state.seed, 1));
    expect(applied.weekStartSnapshot).not.toBeNull();
    expect(applied.weekStartSnapshot!.weekStartSnapshot).toBeNull();
    expect(applied.weekStartSnapshot!.choiceLog).toEqual([]);
    expect(applied.weekStartSnapshot!.classMetrics).toEqual(state.classMetrics);
    // 스냅샷은 JSON으로 직렬화 가능해야 한다(자기 참조 금지).
    expect(() => JSON.stringify(applied)).not.toThrow();
  });
});

describe("사건 엔진과 4주 흐름", () => {
  it("사건 변형은 월요일 결정 태그에 따라 적용되고, 선택 사건은 선택지가 필요하다", () => {
    const state = freshGame();
    // 실제 1주차 카드의 '친구와 앉기' 선택지는 '자율' 태그를 가진다.
    let next = applyDecision(state, getDecisionCardForWeek(1, 0), "friends").state;
    next = beginEvents(next);
    const firstEvent = getEventCardById(next.currentEventId!)!;
    // 두 번째 사건(e1-2)을 '자율' 변형으로 직접 적용한다.
    const e1_2 = getEventCardById("e1-2")!;
    expect(e1_2.variants!.some((v) => v.whenTag === "자율")).toBe(true);
    next = { ...next, currentEventId: "e1-2" };
    const resolved = resolveEvent(e1_2, getWeekDecisionTags(next));
    expect(resolved.variantTag).toBe("자율");
    const autoApplied = applyEvent(next, e1_2);
    expect(autoApplied.state.lastEvent!.variantTag).toBe("자율");
    expect(autoApplied.state.lastEvent!.optionId).toBe(resolved.options[0].id);
    expect(autoApplied.state.lastEvent!.result.reasons.length).toBeGreaterThanOrEqual(2);
    expect(firstEvent.id).not.toBe("");

    // 선택 사건(e2-1)은 옵션 없이 적용하면 오류.
    const choiceEvent = getEventCardById("e2-1")!;
    const beforeChoice = {
      ...next,
      week: 2 as const,
      currentEventId: "e2-1",
      pendingEventIds: ["e2-1", "e2-2"],
      eventCursor: 0,
    };
    expect(() => applyEvent(beforeChoice, choiceEvent)).toThrow(/선택지/);
    expect(() => applyEvent(beforeChoice, choiceEvent, "nope")).toThrow(/선택지/);
    const chosen = applyEvent(beforeChoice, choiceEvent, "draw-lots");
    expect(chosen.state.phase).toBe("eventResult");
    expect(chosen.state.choiceLog.at(-1)).toMatchObject({ week: 2, cardId: "e2-1", optionId: "draw-lots", day: 2 });
    expect(chosen.state.weekEvents).toHaveLength(1);
    expect(() => applyEvent(chosen.state, choiceEvent, "draw-lots")).toThrow();
  });

  it("4주를 끝까지 진행하면 history 4개, choiceLog 12개, finished 상태가 된다", () => {
    let state = freshGame();
    expect(state.phase).toBe("decision");
    expect(getDecisionCardById(state.pendingCardId!)).toBeTruthy();

    for (let week = 1 as 1 | 2 | 3 | 4; week <= 4; week += 1) {
      state = playOneWeek(state, `${week}주차 메모`);
      expect(state.history).toHaveLength(week);
      expect(state.reflections).toHaveLength(week);
      expect(state.classMetrics).toEqual(computeClassMetrics(state.students));
      if (week < 4) {
        expect(state.week).toBe(week + 1);
        expect(state.phase).toBe("decision");
        expect(state.weekStartSnapshot).toBeNull();
        expect(state.choiceLog).toHaveLength(week * 3);
        expect(state.pendingCardId).toBe(getDecisionCardForWeek((week + 1) as 1 | 2 | 3 | 4, 0).id);
      }
    }

    expect(state.week).toBe(4);
    expect(state.phase).toBe("finished");
    expect(state.history.map((h) => h.week)).toEqual([1, 2, 3, 4]);
    expect(state.choiceLog).toHaveLength(12);
    expect(state.choiceLog.filter((entry) => entry.day === 1)).toHaveLength(4);
    expect(state.finalReflection).toHaveLength(3);
    expect(state.finalReflection[0].q).toBe(CONTENT_PACK.finalReflectionQuestions[0]);
    expect(state.reflections[0]).toMatchObject({ week: 1, tags: ["공정을 우선함"], memo: "1주차 메모" });
    expect(state.classMetrics).toEqual(state.history[3].metrics);
    expect(state.weekStartSnapshot).toBeNull();
  });

  it("관찰 사건은 선택지 없이, 선택 사건은 지정 선택지로 적용된다", () => {
    let state = freshGame();
    const card = getDecisionCardForWeek(1, 0);
    state = applyDecision(state, card, card.options[0].id).state;
    state = beginEvents(state);
    const first = getEventCardById(state.currentEventId!)!;
    expect(first.kind).toBe("auto");
    const applied = applyEvent(state, first);
    expect(applied.state.phase).toBe("eventResult");
    expect(applied.state.choiceLog.at(-1)!.day).toBe(2);
    const advanced = advanceFromEventResult(applied.state);
    expect(advanced.phase).toBe("event");
    expect(advanced.currentEventId).toBe(state.pendingEventIds[1]);
    expect(advanced.eventCursor).toBe(1);
  });

  it("이번 주 다시 하기는 주 시작 상태로 되돌리고 이전 주 history는 유지한다", () => {
    let state = freshGame();
    state = playOneWeek(state);
    expect(state.week).toBe(2);
    const week2Start = structuredClone(state);
    const card = getDecisionCardForWeek(2, 0);
    const friends = applyDecision(state, card, "friends");
    const afterFriends = friends.state;
    expect(afterFriends.phase).toBe("decisionResult");
    expect(afterFriends.choiceLog).toHaveLength(4);

    const restored = redoWeek(afterFriends);
    expect(restored.week).toBe(2);
    expect(restored.phase).toBe("decision");
    expect(restored.history).toEqual(week2Start.history);
    expect(restored.history).toHaveLength(1);
    expect(restored.reflections).toEqual(week2Start.reflections);
    expect(restored.choiceLog).toEqual(week2Start.choiceLog);
    expect(restored.classMetrics).toEqual(week2Start.classMetrics);
    expect(restored.students).toEqual(week2Start.students);
    expect(restored.seatOrder).toEqual(week2Start.seatOrder);
    expect(restored.groups).toEqual(week2Start.groups);
    expect(restored.weekStartSnapshot).toBeNull();
    expect(restored.pendingCardId).toBe(card.id);

    const mixed = applyDecision(restored, card, "mixed");
    expect(mixed.result.deltas).not.toEqual(friends.result.deltas);
    expect(redoWeek(mixed.state).week).toBe(2);
    expect(() => redoWeek(freshGame())).toThrow();
  });

  it("주간 반성을 마치면 메모를 정리해 저장하고, 4주 후에는 되돌릴 수 없다", () => {
    let state = freshGame();
    state = playOneWeek(state, "1주차 메모");
    expect(state.reflections[0].memo).toBe("1주차 메모");

    const summaryState: GameState = { ...freshGame(), phase: "weekSummary" };
    const completed = completeWeek(summaryState, {
      tags: ["공정을 우선함", "공정을 우선함", "분위기를 살핌", "책임을 나눔"],
      memo: "  메모\u0000입니다  ",
    });
    expect(completed.reflections[0].tags).toEqual(["공정을 우선함", "분위기를 살핌"]);
    expect(completed.reflections[0].memo).toBe("메모 입니다");

    let finished = freshGame();
    for (let i = 0; i < 3; i += 1) finished = playOneWeek(finished);
    finished = playOneWeek(finished);
    expect(finished.phase).toBe("finished");
    expect(() => redoWeek(finished)).toThrow();
    expect(() => completeWeek(finished, { tags: [], memo: "" })).toThrow();
 });
});

// makeMetrics가 테스트에서도 쓰이는지 확인(타입·수입 정리용)
void makeMetrics;
