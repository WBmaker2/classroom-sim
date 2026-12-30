// 순수 시뮬레이션 엔진. 상태를 직접 바꾸지 않고 새 상태와 결과를 돌려준다.
// 시드 RNG는 좌석/모둠 배치에만 쓰며, 선택 적용 자체에는 무작위성이 없다.

import { REFLECTION_TAGS } from "../data/content.ts";
import {
  describeChoiceLog,
  getDecisionCardById,
  getDecisionCardForWeek,
  getEventDayNumber,
  getWeekDecisionTags,
  getWeekEventOrder,
  resolveEvent,
} from "./content.ts";
import { DEFAULT_PACK_ID, getPackById } from "./packs.ts";
import { buildLayout, type LayoutPlan } from "./layout.ts";
import {
  clampMetric,
  cloneMetrics,
  computeClassMetrics,
  makeMetrics,
  metricDeltas,
  roundHalfAwayFromZero,
  sumAbsDelta,
} from "./metrics.ts";
import { rngFromSeed } from "./rng.ts";
import { deriveMood } from "./students.ts";
import type {
  DecisionCard,
  DecisionOption,
  DecisionResult,
  EventCard,
  GameState,
  MetricKey,
  Metrics,
  StudentProfile,
  StudentState,
  Week,
  WeekBranch,
} from "./types.ts";

export { computeClassMetrics };

function packIdOf(state: Pick<GameState, "packId">): string {
  return state.packId ?? DEFAULT_PACK_ID;
}

const FALLBACK_REASONS = [
  "선택의 영향이 교실 곳곳에 조금씩 이어졌어요.",
  "학생마다 느끼는 변화의 크기가 조금씩 달랐어요.",
];

type ReasonCandidate = { reason: string; weight: number; order: number };

function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

/** 제어문자를 공백으로 바꾸고 길이를 제한한다. */
function cleanText(value: string, maxLength: number): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength)
    .trim();
}

/** 선택 적용 직전의 주 시작 상태를 만든다. 자기 참조가 생기지 않게 스냅샷을 비운다. */
function makeWeekStartSnapshot(state: GameState): GameState {
  const snapshot = cloneState(state);
  snapshot.phase = "decision";
  snapshot.weekStartSnapshot = null;
  snapshot.lastDecision = null;
  snapshot.lastEvent = null;
  snapshot.pendingEventIds = [];
  snapshot.eventCursor = 0;
  snapshot.currentEventId = null;
  snapshot.weekEvents = [];
  snapshot.predicted = "";
  snapshot.predictedDirections = {};
  snapshot.weekBranches = [];
  // 이번 주에 고른 영향 학생은 주 시작 상태에 남기지 않는다.
  snapshot.impactPicks = (state.impactPicks ?? []).filter((pick) => pick.week < state.week);
  return snapshot;
}

function resolveTargets(rule: DecisionOption["effects"][number], profiles: readonly StudentProfile[], focusIds: readonly string[]): StudentProfile[] {
  const per = rule.per;
  if (rule.appliesTo === "all") return [...profiles];
  if (rule.appliesTo === "selected") {
    const selected = new Set(focusIds);
    return profiles.filter((profile) => selected.has(profile.id));
  }
  if (per) {
    return profiles.filter((profile) => {
      if (per.studentId !== undefined && profile.id !== per.studentId) return false;
      if (per.relation !== undefined && !profile.relation.some((relation) => relation.kind === per.relation)) return false;
      if (per.noteIncludes !== undefined && !profile.note.includes(per.noteIncludes)) return false;
      return true;
    });
  }
  return rule.appliesTo === "condition" ? [] : [...profiles];
}

type EvaluateOptions = {
  focusIds: readonly string[];
  relationSensitive: boolean;
  groups: Record<string, number>;
  beforeClass: Metrics;
};

type EvaluateOutcome = {
  students: StudentState[];
  classMetrics: Metrics;
  result: DecisionResult;
};

/** 선택지 하나를 학생 상태에 적용하고 결과(지표·반응·이유)를 만든다. */
function evaluateOption(
  profiles: readonly StudentProfile[],
  studentsInput: readonly StudentState[],
  option: DecisionOption,
  options: EvaluateOptions,
): EvaluateOutcome {
  const students: StudentState[] = studentsInput.map((student) => ({
    ...student,
    metrics: { ...student.metrics },
  }));
  const studentById = new Map(students.map((student) => [student.id, student]));
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const beforeById = new Map(students.map((student) => [student.id, { ...student.metrics }]));
  const candidates: ReasonCandidate[] = [];
  let order = 0;

  const applyDelta = (studentId: string, metric: MetricKey, delta: number): number => {
    const student = studentById.get(studentId);
    if (!student) return 0;
    const previous = student.metrics[metric];
    const next = clampMetric(previous + delta);
    student.metrics[metric] = next;
    return next - previous;
  };

  // 1) 선택지의 효과 규칙
  for (const rule of option.effects) {
    const targets = resolveTargets(rule, profiles, options.focusIds);
    let weight = 0;
    for (const profile of targets) {
      if (!studentById.has(profile.id)) continue;
      const sensitivity = profile.sensitivity[rule.metric] ?? 1;
      const multiplier = rule.multiplier ?? 1;
      const delta = roundHalfAwayFromZero(rule.base * sensitivity * multiplier);
      weight += Math.abs(applyDelta(profile.id, rule.metric, delta));
    }
    if (weight > 0) {
      candidates.push({ reason: rule.reason, weight, order: order++ });
    }
  }

  // 2) 관계 보정: 같은 모둠(같은 열)에 가까운/어색한 관계가 함께 있으면 각 학생에게 적용
  if (options.relationSensitive) {
    const handledPairs = new Set<string>();
    let closeWeight = 0;
    let awkwardWeight = 0;
    const relationOrder = order++;
    for (const profile of profiles) {
      for (const relation of profile.relation) {
        const pairKey = `${[profile.id, relation.studentId].sort().join("|")}:${relation.kind}`;
        if (handledPairs.has(pairKey)) continue;
        handledPairs.add(pairKey);
        const groupA = options.groups[profile.id];
        const groupB = options.groups[relation.studentId];
        if (groupA === undefined || groupA !== groupB) continue;
        if (relation.kind === "close") {
          closeWeight += Math.abs(applyDelta(profile.id, "participation", 2));
          closeWeight += Math.abs(applyDelta(relation.studentId, "participation", 2));
        } else {
          awkwardWeight += Math.abs(applyDelta(profile.id, "safety", -2));
          awkwardWeight += Math.abs(applyDelta(relation.studentId, "safety", -2));
        }
      }
    }
    if (closeWeight > 0) {
      candidates.push({
        reason: "가까운 친구와 같은 모둠이 되어 참여가 조금 올랐어요.",
        weight: closeWeight,
        order: relationOrder,
      });
    }
    if (awkwardWeight > 0) {
      candidates.push({
        reason: "어색한 친구와 같은 모둠이 되어 안전이 조금 낮아졌어요.",
        weight: awkwardWeight,
        order: relationOrder + 0.5,
      });
    }
  }

  for (const student of students) student.mood = deriveMood(student.metrics);

  const classMetrics = computeClassMetrics(students);
  const deltas = metricDeltas(options.beforeClass, classMetrics);

  const studentChanges = students.map((student) => {
    const before = beforeById.get(student.id) ?? makeMetrics(0, 0, 0, 0);
    const change = metricDeltas(before, student.metrics);
    return {
      studentId: student.id,
      name: profileById.get(student.id)?.name ?? student.id,
      deltas: change,
      totalAbs: sumAbsDelta(change),
    };
  });
  const totalAbsById = new Map(studentChanges.map((change) => [change.studentId, change.totalAbs]));

  // 반응은 영향이 큰 학생 순으로 2~3명.
  const reactionRows = option.studentReactions.map((reaction, index) => ({
    reaction,
    index,
    abs: totalAbsById.get(reaction.studentId) ?? 0,
  }));
  reactionRows.sort((a, b) => b.abs - a.abs || a.index - b.index);
  const reactions = reactionRows.slice(0, 3).map(({ reaction }) => ({
    studentId: reaction.studentId,
    name: profileById.get(reaction.studentId)?.name ?? reaction.studentId,
    text: reaction.text,
  }));

  const sortedReasons = [...candidates].sort((a, b) => b.weight - a.weight || a.order - b.order);
  const reasons = sortedReasons.slice(0, 3).map((candidate) => candidate.reason);
  for (const fallback of FALLBACK_REASONS) {
    if (reasons.length >= 2) break;
    if (!reasons.includes(fallback)) reasons.push(fallback);
  }

  return {
    students,
    classMetrics,
    result: {
      before: cloneMetrics(options.beforeClass),
      after: cloneMetrics(classMetrics),
      deltas,
      reactions,
      reasons: reasons.slice(0, 3),
      studentChanges,
      completedWeek: false,
    },
  };
}

function resolveLayoutPlans(option: DecisionOption): LayoutPlan[] {
  const plans: LayoutPlan[] = [];
  if (option.seatingPlan) plans.push({ kind: "seating", plan: option.seatingPlan });
  if (option.groupingPlan) plans.push({ kind: "grouping", plan: option.groupingPlan });
  return plans;
}

/** 월요일 의사결정을 적용한다. */
export function applyDecision(state: GameState, card: DecisionCard, optionId: string): { state: GameState; result: DecisionResult } {
  if (state.phase !== "decision") {
    throw new Error("지금은 의사결정을 적용할 수 없는 단계입니다.");
  }
  if (card.week !== state.week) {
    throw new Error("이번 주차의 카드가 아닙니다.");
  }
  if (state.pendingCardId !== null && state.pendingCardId !== card.id) {
    throw new Error("이번 주에 예정된 카드가 아닙니다.");
  }
  const option = card.options.find((candidate) => candidate.id === optionId);
  if (!option) {
    throw new Error(`선택지 '${optionId}'를 찾을 수 없습니다.`);
  }

  const snapshot = state.weekStartSnapshot ? cloneState(state.weekStartSnapshot) : makeWeekStartSnapshot(state);
  const working = cloneState(state);
  working.weekStartSnapshot = snapshot;

  let groups = { ...working.groups };
  let seatOrder = [...working.seatOrder];
  for (const plan of resolveLayoutPlans(option)) {
    const layoutRng = rngFromSeed(`layout:${state.seed}:${state.week}:${card.id}:${option.id}:${plan.kind}:${plan.plan}`);
    const layout = buildLayout(working.profiles, plan, layoutRng);
    groups = layout.groups;
    seatOrder = layout.seatOrder;
  }

  const beforeClass = cloneMetrics(working.classMetrics);
  const outcome = evaluateOption(working.profiles, working.students, option, {
    focusIds: card.focusStudentIds ?? [],
    relationSensitive: Boolean(card.relationSensitive) || Boolean(option.relationSensitive),
    groups,
    beforeClass,
  });

  working.students = outcome.students;
  working.classMetrics = outcome.classMetrics;
  working.groups = groups;
  working.seatOrder = seatOrder;
  working.phase = "decisionResult";
  working.pendingCardId = card.id;
  working.pendingEventIds = getWeekEventOrder(state.seed, state.week, packIdOf(state));
  working.eventCursor = 0;
  working.currentEventId = null;
  working.lastDecision = { cardId: card.id, optionId, result: outcome.result };
  working.lastEvent = null;
  working.weekEvents = [];
  working.predicted = cleanText(state.predicted, 60);
  working.choiceLog = [...state.choiceLog, { week: state.week, cardId: card.id, optionId, day: 1 }];

  return { state: working, result: outcome.result };
}

/** 결과 패널 다음에 화요일 사건을 시작한다. */
export function beginEvents(state: GameState): GameState {
  if (state.phase !== "decisionResult") {
    throw new Error("의사결정 결과 단계에서만 사건을 시작할 수 있습니다.");
  }
  const next = cloneState(state);
  next.eventCursor = 0;
  next.currentEventId = next.pendingEventIds[0] ?? null;
  next.lastEvent = null;
  next.phase = next.currentEventId ? "event" : "weekSummary";
  return next;
}

/** 화~목 사건 카드를 적용한다. 관찰 카드는 optionId 없이, 선택 카드는 optionId와 함께 호출한다. */
export function applyEvent(state: GameState, event: EventCard, optionId?: string): { state: GameState; result: DecisionResult } {
  if (state.phase !== "event") {
    throw new Error("지금은 사건을 적용할 수 없는 단계입니다.");
  }
  if (state.currentEventId !== event.id) {
    throw new Error("현재 진행 중인 사건이 아닙니다.");
  }
  if (event.week !== state.week) {
    throw new Error("이번 주차의 사건이 아닙니다.");
  }

  const resolved = resolveEvent(event, getWeekDecisionTags(state));
  let chosen: DecisionOption | undefined;
  if (event.kind === "auto") {
    chosen = resolved.options[0];
  } else {
    if (!optionId) throw new Error("선택 사건에는 선택지가 필요합니다.");
    chosen = resolved.options.find((option) => option.id === optionId);
  }
  if (!chosen) {
    throw new Error(`사건 선택지 '${optionId ?? ""}'를 찾을 수 없습니다.`);
  }

  const working = cloneState(state);
  const beforeClass = cloneMetrics(working.classMetrics);
  const outcome = evaluateOption(working.profiles, working.students, chosen, {
    focusIds: [],
    relationSensitive: Boolean(event.relationSensitive) || Boolean(chosen.relationSensitive),
    groups: working.groups,
    beforeClass,
  });

  working.students = outcome.students;
  working.classMetrics = outcome.classMetrics;
  working.phase = "eventResult";
  working.lastEvent = {
    cardId: event.id,
    optionId: chosen.id,
    variantTag: resolved.variantTag,
    result: outcome.result,
  };
  working.choiceLog = [
    ...state.choiceLog,
    { week: state.week, cardId: event.id, optionId: chosen.id, day: getEventDayNumber(state.eventCursor) },
  ];
  working.weekEvents = [
    ...state.weekEvents,
    { cardId: event.id, optionId: chosen.id, deltas: cloneMetrics(outcome.result.deltas) },
  ];

  return { state: working, result: outcome.result };
}

/** 사건 결과를 확인한 뒤 다음 사건 또는 금요일 반성으로 넘어간다. */
export function advanceFromEventResult(state: GameState): GameState {
  if (state.phase !== "eventResult") {
    throw new Error("사건 결과 단계에서만 다음으로 넘어갈 수 있습니다.");
  }
  const next = cloneState(state);
  const nextCursor = state.eventCursor + 1;
  if (nextCursor < state.pendingEventIds.length) {
    next.eventCursor = nextCursor;
    next.currentEventId = state.pendingEventIds[nextCursor];
    next.lastEvent = null;
    next.phase = "event";
  } else {
    next.eventCursor = state.eventCursor;
    next.currentEventId = null;
    next.phase = "weekSummary";
  }
  return next;
}

function cleanTags(tags: readonly string[]): string[] {
  const allowed = new Set(REFLECTION_TAGS);
  const result: string[] = [];
  for (const tag of tags) {
    if (typeof tag !== "string") continue;
    const trimmed = tag.trim();
    if (!allowed.has(trimmed) || result.includes(trimmed)) continue;
    result.push(trimmed);
    if (result.length >= 2) break;
  }
  return result;
}

/** 금요일 반성을 저장하고 다음 주(또는 finished)로 넘어간다. */
export function completeWeek(state: GameState, reflection: { tags: string[]; memo: string }): GameState {
  if (state.phase !== "weekSummary") {
    throw new Error("주간 반성 단계에서만 주를 마칠 수 있습니다.");
  }
  const working = cloneState(state);
  const cleanMemo = cleanText(reflection.memo ?? "", 100);
  working.history = [...state.history, { week: state.week, metrics: { ...state.classMetrics } }];
  working.reflections = [...state.reflections, { week: state.week, tags: cleanTags(reflection.tags ?? []), memo: cleanMemo }];

  const packId = packIdOf(state);
  if (state.week === 4) {
    const finalQuestions = getPackById(packId).finalReflectionQuestions;
    working.phase = "finished";
    working.pendingCardId = null;
    working.pendingEventIds = [];
    working.currentEventId = null;
    working.eventCursor = 0;
    working.weekStartSnapshot = null;
    working.weekBranches = [];
    working.finalReflection = state.finalReflection.length === 3
      ? state.finalReflection.map((item, index) => ({
          q: finalQuestions[index] ?? item.q,
          a: item.a,
        }))
      : finalQuestions.map((q) => ({ q, a: "" }));
    return working;
  }

  const nextWeek = (state.week + 1) as Week;
  working.week = nextWeek;
  working.phase = "decision";
  working.pendingCardId = getDecisionCardForWeek(nextWeek, 0, packId).id;
  working.pendingEventIds = [];
  working.eventCursor = 0;
  working.currentEventId = null;
  working.lastDecision = null;
  working.lastEvent = null;
  working.weekEvents = [];
  working.predicted = "";
  working.predictedDirections = {};
  working.weekBranches = [];
  working.finalReflection = [];
  working.weekStartSnapshot = null;
  return working;
}

/** 다시 하기로 버려지는 도전을 비교용 기록으로 만든다. */
function buildWeekBranch(state: GameState): WeekBranch | null {
  if (!state.weekStartSnapshot) return null;
  const packId = packIdOf(state);
  const stage: WeekBranch["stage"] = state.phase === "weekSummary" ? "week" : state.phase === "decisionResult" ? "decision" : "event";
  const stageLabel = stage === "week" ? "주간 반성" : stage === "decision" ? "결정 직후" : "사건 진행 중";
  const start = state.weekStartSnapshot.classMetrics;
  const end = cloneMetrics(state.classMetrics);

  let decision: WeekBranch["decision"] = null;
  if (state.lastDecision) {
    const card = getDecisionCardById(state.lastDecision.cardId, packId);
    const option = card?.options.find((candidate) => candidate.id === state.lastDecision!.optionId);
    decision = {
      cardId: state.lastDecision.cardId,
      cardTitle: card?.title ?? state.lastDecision.cardId,
      optionId: state.lastDecision.optionId,
      optionLabel: option?.label ?? state.lastDecision.optionId,
      deltas: cloneMetrics(state.lastDecision.result.deltas),
      predicted: state.predicted,
      predictedDirections: { ...(state.predictedDirections ?? {}) },
      reactions: state.lastDecision.result.reactions.map((reaction) => ({ ...reaction })),
    };
  }

  const eventChoices = state.weekEvents.map((event, index) => {
    const described = describeChoiceLog(
      { week: state.week, cardId: event.cardId, optionId: event.optionId, day: getEventDayNumber(index) },
      packId,
    );
    return {
      cardId: event.cardId,
      title: described.cardTitle,
      optionLabel: described.optionLabel,
      deltas: cloneMetrics(event.deltas),
    };
  });

  return {
    id: `${state.week}-${(state.weekBranches?.length ?? 0) + 1}`,
    week: state.week,
    stage,
    stageLabel,
    decision,
    endMetrics: end,
    deltas: metricDeltas(start, end),
    eventChoices,
  };
}

/** 이번 주 시작 시점으로 되돌린다. 이전 주 history·기록은 유지되고 버린 도전은 분기 비교에 남는다. */
export function redoWeek(state: GameState): GameState {
  if (state.phase === "finished") {
    throw new Error("마친 운영은 이번 주 다시 하기로 되돌릴 수 없습니다.");
  }
  if (!state.weekStartSnapshot) {
    throw new Error("되돌릴 수 있는 주 시작 기록이 없습니다.");
  }
  const branch = buildWeekBranch(state);
  const restored = cloneState(state.weekStartSnapshot);
  restored.weekStartSnapshot = null;
  restored.settings = { ...state.settings };
  restored.predicted = "";
  restored.predictedDirections = {};
  const existingBranches = (state.weekBranches ?? []).filter((item) => item.week === state.week);
  restored.weekBranches = (branch ? [...existingBranches, branch] : existingBranches).slice(-3);
  return restored;
}
