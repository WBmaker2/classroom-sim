// 주간 반성, 최종 결산, "우리 반 이야기", 운영 요약 생성.

import { DISCLAIMER, REFLECTION_TAGS } from "../data/content.ts";
import { describeChoiceLog, getDecisionCardById, getEventOptionById, getEventCardById } from "./content.ts";
import { getPackById, getWeekDescriptionForPack, getWeekThemeForPack } from "./packs.ts";
import {
  METRIC_KEYS,
  METRIC_LABEL,
  cloneMetrics,
  interpretLevel,
  metricDeltas,
  metricReading,
} from "./metrics.ts";
import type {
  EndingChoice,
  EndingImpact,
  EndingReport,
  EndingTimelineWeek,
  GameState,
  MetricKey,
  MetricReading,
  RunSummary,
  StudentProfile,
  StudentReflection,
  WeeklySummary,
} from "./types.ts";

/** 주간 반성 화면에 필요한 모든 값을 계산한다. */
export function buildWeeklySummary(state: GameState): WeeklySummary {
  const pack = getPackById(state.packId);
  const startMetrics = cloneMetrics(state.weekStartSnapshot?.classMetrics ?? state.classMetrics);
  const endMetrics = cloneMetrics(state.classMetrics);
  const deltas = metricDeltas(startMetrics, endMetrics);

  let biggestMetric: MetricKey = METRIC_KEYS[0];
  let biggestAbs = -1;
  for (const key of METRIC_KEYS) {
    const abs = Math.abs(deltas[key]);
    if (abs > biggestAbs) {
      biggestAbs = abs;
      biggestMetric = key;
    }
  }
  const biggestDelta = deltas[biggestMetric];

  const eventSummaries = state.weekEvents.map((item) => {
    const card = getEventCardById(item.cardId, state.packId);
    const option = card ? getEventOptionById(card, item.optionId) : undefined;
    return {
      cardId: item.cardId,
      title: card?.title ?? item.cardId,
      optionLabel: option?.label ?? item.optionId,
      deltas: cloneMetrics(item.deltas),
    };
  });

  const reactions = (state.lastDecision?.result.reactions ?? []).slice(0, 2).map((reaction) => ({ ...reaction }));
  const questions = pack.weeklyReflectionQuestions[state.week] ?? ["이번 주 선택에서 가장 고민한 점은 무엇이었나요?", "다음 주에 바꿔 보고 싶은 것은 무엇인가요?"];
  const impactPick = buildImpactPickForWeek(state, state.week);

  return {
    week: state.week,
    theme: getWeekThemeForPack(pack, state.week),
    description: getWeekDescriptionForPack(pack, state.week),
    startMetrics,
    endMetrics,
    deltas,
    biggestChange: { metric: biggestMetric, delta: biggestDelta, changed: biggestDelta !== 0 },
    reactions,
    events: eventSummaries,
    questions: [questions[0], questions[1]],
    suggestedTags: [...REFLECTION_TAGS],
    impactPick,
  };
}

function buildImpactPickForWeek(state: GameState, week: GameState["week"]): EndingImpact | null {
  if (week !== 1 && week !== 2 && week !== 3 && week !== 4) return null;
  const picks = (state.impactPicks ?? []).filter((pick) => pick.week === week);
  const pick = picks[picks.length - 1];
  if (!pick) return null;
  const profile = state.profiles.find((item) => item.id === pick.studentId);
  if (!profile) return null;
  const card = getDecisionCardById(pick.cardId, state.packId);
  return {
    week,
    cardId: pick.cardId,
    studentId: pick.studentId,
    name: profile.name,
    cardTitle: card?.title ?? "월요일 결정",
  };
}

/** 4주 타임라인: 주제·월요일 결정·사건 선택·지표 변화·태그를 주차별로 묶는다. */
function buildTimeline(
  state: GameState,
  choices: readonly EndingChoice[],
  sortedHistory: EndingReport["history"],
): EndingTimelineWeek[] {
  const pack = getPackById(state.packId);
  const historyByWeek = new Map(sortedHistory.map((item) => [item.week, cloneMetrics(item.metrics)]));
  const weeks = [1, 2, 3, 4] as const;
  return weeks.map((week) => {
    const weekChoices = choices.filter((choice) => choice.week === week);
    const decisionChoice = weekChoices.find((choice) => choice.day === 1) ?? null;
    const eventChoices = weekChoices.filter((choice) => choice.day !== 1);
    const previousWeek = (week - 1) as 1 | 2 | 3 | 4;
    const startMetrics =
      week === 1
        ? cloneMetrics(state.initialMetrics)
        : historyByWeek.get(previousWeek) ?? cloneMetrics(state.initialMetrics);
    const endMetrics =
      historyByWeek.get(week) ?? (week === 4 ? cloneMetrics(state.classMetrics) : cloneMetrics(startMetrics));
    const tags: string[] = [];
    for (const choice of weekChoices) {
      for (const tag of choice.tags) {
        if (!tags.includes(tag)) tags.push(tag);
      }
    }
    return {
      week,
      theme: getWeekThemeForPack(pack, week),
      decision: decisionChoice
        ? {
            cardId: decisionChoice.cardId,
            cardTitle: decisionChoice.cardTitle,
            optionLabel: decisionChoice.optionLabel,
          }
        : null,
      events: eventChoices.map((choice) => ({
        cardId: choice.cardId,
        title: choice.cardTitle,
        optionLabel: choice.optionLabel,
      })),
      endMetrics,
      startMetrics,
      deltas: metricDeltas(startMetrics, endMetrics),
      tags: tags.slice(0, 4),
    };
  });
}

type ThemeClause = { tags: string[]; clause: string };

const THEME_CLAUSES: ThemeClause[] = [
  { tags: ["민주", "투표"], clause: "함께 의견을 모아 약속을 정하고" },
  { tags: ["자율", "선택", "학생 의견"], clause: "학생들이 직접 고르고 스스로 책임지며" },
  { tags: ["질서", "명확", "규칙", "기준"], clause: "분명한 약속으로 하루를 정돈하고" },
  { tags: ["공정", "순서", "기회"], clause: "모두에게 고른 기회를 주려 노력하고" },
  { tags: ["배려", "지원", "경청", "초대"], clause: "어려운 순간에 서로의 이야기를 들으며" },
  { tags: ["책임", "협력", "점검"], clause: "맡은 일을 함께 나누어 해내며" },
  { tags: ["친구", "어울림", "관계"], clause: "서로를 알아 가는 시간을 만들고" },
  { tags: ["기록", "이야기", "마무리"], clause: "지난 시간을 이야기로 남기며" },
];

function countTags(state: GameState): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (tag: string, weight: number) => {
    counts.set(tag, (counts.get(tag) ?? 0) + weight);
  };
  for (const entry of state.choiceLog) {
    const description = describeChoiceLog(entry, state.packId);
    for (const tag of description.tags) add(tag, entry.day === 1 ? 2 : 1);
  }
  for (const reflection of state.reflections) {
    for (const tag of reflection.tags) {
      if (tag.includes("공정")) add("공정", 1);
      else if (tag.includes("규칙")) add("규칙", 1);
      else if (tag.includes("학생 의견")) add("학생 의견", 1);
      else if (tag.includes("배려")) add("배려", 1);
      else if (tag.includes("책임")) add("책임", 1);
    }
  }
  return counts;
}

function buildOpeningSentence(state: GameState): string {
  const counts = countTags(state);
  const scored = THEME_CLAUSES.map((theme, index) => ({
    theme,
    index,
    score: theme.tags.reduce((sum, tag) => sum + (counts.get(tag) ?? 0), 0),
  }));
  const chosen = scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 2);

  if (chosen.length === 0) {
    return "우리 반은 작은 결정을 하나씩 함께 풀어 가며 4주를 보냈어요.";
  }
  if (chosen.length === 1) {
    return `우리 반은 ${chosen[0].theme.clause} 4주를 보냈어요.`;
  }
  return `우리 반은 ${chosen[0].theme.clause} ${chosen[1].theme.clause} 4주를 보냈어요.`;
}

const SUBJECT_PARTICLE: Record<MetricKey, string> = {
  participation: "참여가",
  safety: "안전이",
  fairness: "공정이",
  responsibility: "책임이",
};

const TOPIC_PARTICLE: Record<MetricKey, string> = {
  participation: "참여는",
  safety: "안전은",
  fairness: "공정은",
  responsibility: "책임은",
};

function endingPlacePhrase(metric: MetricKey, value: number): string {
  const level = interpretLevel(value);
  if (level === "꾸준함") return "꾸준한 자리";
  if (level === "더 키워 볼 여지") return "더 키워 볼 여지가 있는 자리";
  switch (metric) {
    case "participation":
      return "활발한 자리";
    case "safety":
      return "든든한 자리";
    case "fairness":
      return "고르게 퍼진 자리";
    case "responsibility":
      return "단단한 자리";
  }
}

function buildStorySentences(state: GameState): string[] {
  const opening = buildOpeningSentence(state);
  const m = state.classMetrics;
  const summary = `그 결과 참여 ${m.participation}, 안전 ${m.safety}, 공정 ${m.fairness}, 책임 ${m.responsibility}, 이렇게 네 지표로 마무리되었어요.`;

  const gains = metricDeltas(state.initialMetrics, state.classMetrics);
  let grownMetric: MetricKey | null = null;
  let grownValue = 0;
  for (const key of METRIC_KEYS) {
    if (gains[key] > grownValue) {
      grownValue = gains[key];
      grownMetric = key;
    }
  }
  let lowestMetric: MetricKey = METRIC_KEYS[0];
  for (const key of METRIC_KEYS) {
    if (m[key] < m[lowestMetric]) lowestMetric = key;
  }

  let growthSentence: string;
  if (grownMetric && grownValue > 0) {
    growthSentence = `처음보다 ${SUBJECT_PARTICLE[grownMetric]} ${grownValue}만큼 자랐고, ${TOPIC_PARTICLE[lowestMetric]} ${m[lowestMetric]}, ${endingPlacePhrase(lowestMetric, m[lowestMetric])}예요.`;
  } else {
    const values = METRIC_KEYS.map((key) => m[key]);
    growthSentence = `처음과 견주어 크게 오른 지표는 없었지만, 네 지표 모두 ${Math.min(...values)}~${Math.max(...values)} 사이에서 꾸준히 이어졌어요.`;
  }

  const closing =
    "정답이 하나인 선택은 없었지만, 각 선택이 누구에게 어떤 영향을 주었는지 돌아보는 마음이 우리 반의 다음 약속이 될 거예요.";
  return [opening, summary, growthSentence, closing];
}

const STUDENT_TEMPLATES: Record<MetricKey, { up: string[]; down: string[] }> = {
  participation: {
    up: [
      "내 의견을 낼 기회가 생겨 수업 시간이 기다려졌어요.",
      "친구들과 함께 이야기할 일이 많아 즐거웠어요.",
      "먼저 손을 들어 볼 용기가 조금 생겼어요.",
      "모둠에서 내 생각을 말할 때 반응이 좋아 뿌듯했어요.",
      "수업 시간에 질문하고 답하며 배움이 더 커졌어요.",
      "친구들 앞에서 말하는 게 전보다 편해졌어요.",
    ],
    down: [
      "가끔은 조용히 있고 싶었지만, 곁에서 챙겨 줘서 고마웠어요.",
      "발표할 기회가 줄어 아쉬웠지만 다음에 다시 해 보고 싶어요.",
      "내 이야기를 덜 나눈 것 같아 다음에는 조금 더 말해 볼래요.",
      "하고 싶은 말이 있어도 참았던 순간이 있었어요.",
      "다음에는 손을 더 자주 들어 보고 싶어요.",
      "조용히 듣는 것도 좋았지만 함께 나누고 싶어요.",
    ],
  },
  safety: {
    up: [
      "교실이 편안해서 하루를 보내기가 한결 수월했어요.",
      "내 속도를 지켜 줄 수 있는 순간이 있어 마음이 놓였어요.",
      "곁에 믿을 만한 친구가 있어 학교 오는 길이 가벼웠어요.",
      "선생님과 친구들이 내 이야기를 들어 줘 마음이 놓였어요.",
      "교실 규칙이 분명해서 안심하고 지낼 수 있었어요.",
      "힘든 날에도 곁에 있어 주는 친구가 있어 든든했어요.",
    ],
    down: [
      "조금 긴장되는 순간도 있었지만, 친구들과 이야기하며 괜찮아졌어요.",
      "편안함이 조금 흔들렸지만 다음에는 더 편한 자리를 찾고 싶어요.",
      "마음이 조심스러울 때도 있었는데, 다음에는 먼저 이야기해 볼래요.",
      "소란스러운 날에는 집중하기가 조금 힘들었어요.",
      "내가 편하게 있을 자리를 다시 찾아보고 싶어요.",
      "마음이 급할 때 잠시 쉬어 갈 수 있으면 좋겠어요.",
    ],
  },
  fairness: {
    up: [
      "모두에게 같은 기회를 주려는 모습이 공평하게 느껴졌어요.",
      "규칙이 한쪽으로 치우치지 않아 믿음이 갔어요.",
      "차례를 고르게 나누는 모습을 보며 배운 점이 많아요.",
      "모둠 역할을 돌아가며 맡아 기회가 고르다고 느꼈어요.",
      "의견이 갈릴 때도 함께 정한 기준을 지켰어요.",
      "작은 일도 공평하게 나누려는 노력이 보였어요.",
    ],
    down: [
      "조금 아쉬운 순간도 있었지만, 다음에는 더 고르게 나눌 수 있을 거예요.",
      "누군가는 양보하고 누군가는 더 가져간 적이 있었어요. 다음엔 함께 나누고 싶어요.",
      "기준이 조금 아쉬웠지만, 함께 이야기하면 나아질 것 같아요.",
      "친한 친구끼리 더 많이 맡는 일이 있어 아쉬웠어요.",
      "다음에는 역할을 나눌 때 함께 의논해 보고 싶어요.",
      "기회가 조금 더 고르게 돌아가면 좋겠어요.",
    ],
  },
  responsibility: {
    up: [
      "맡은 일을 끝까지 해내는 게 뿌듯했어요.",
      "내가 고른 일을 스스로 챙기며 책임감이 자랐어요.",
      "작은 약속 하나를 지킬 때마다 마음이 단단해졌어요.",
      "친구가 어려워할 때 내가 맡은 일을 도울 수 있었어요.",
      "약속한 시간을 지키니 하루가 차분하게 흘러갔어요.",
      "내가 정한 계획을 하나씩 해내는 기분이 좋았어요.",
    ],
    down: [
      "해야 할 일을 놓친 적도 있지만, 다음에는 계획을 세워 해 보고 싶어요.",
      "내 몫을 조금 더 챙겨 보면 좋겠다고 생각했어요.",
      "다음에는 조금 더 미리 준비해서 맡은 일을 끝까지 해 볼래요.",
      "준비물을 빠뜨려 친구에게 미안한 마음이 들었어요.",
      "다음에는 알림을 적어 두고 잊지 않도록 해 볼래요.",
      "작은 약속부터 다시 하나씩 지켜 보고 싶어요.",
    ],
  },
};

const NEUTRAL_TEMPLATES = [
  "4주 동안 함께한 순간들이 오래 기억에 남을 것 같아요.",
  "우리 반의 이야기를 옆에서 지켜보며 많은 걸 배웠어요.",
  "처음에는 낯설었는데 이제는 우리 반이 조금 더 가깝게 느껴져요.",
  "4주 동안 나도 모르게 조금씩 자란 것 같아요.",
];

function buildStudentReflection(
  state: GameState,
  profile: StudentProfile,
  templateCursor: Map<string, number>,
): StudentReflection {
  const finalMetrics = state.students.find((student) => student.id === profile.id)?.metrics ?? profile.initial;
  const changes = metricDeltas(profile.initial, finalMetrics);

  let topMetric: MetricKey | null = null;
  let topAbs = 0;
  let topDelta = 0;
  for (const key of METRIC_KEYS) {
    const abs = Math.abs(changes[key]);
    if (abs > topAbs) {
      topAbs = abs;
      topMetric = key;
      topDelta = changes[key];
    }
  }
  // 같은 방향의 소회가 겹치지 않도록 학생 순서대로 문장을 돌려 쓴다. (시드와 무관하게 결정적)
  let text: string;
  if (!topMetric || topDelta === 0) {
    const cursor = templateCursor.get("neutral") ?? 0;
    text = NEUTRAL_TEMPLATES[cursor % NEUTRAL_TEMPLATES.length];
    templateCursor.set("neutral", cursor + 1);
  } else {
    const direction = topDelta > 0 ? "up" : "down";
    const key = `${topMetric}:${direction}`;
    const templates = STUDENT_TEMPLATES[topMetric][direction];
    const cursor = templateCursor.get(key) ?? 0;
    text = templates[cursor % templates.length];
    templateCursor.set(key, cursor + 1);
  }
  return { studentId: profile.id, name: profile.name, text };
}

function collectTopTags(state: GameState): string[] {
  const counts = new Map<string, number>();
  const order: string[] = [];
  const add = (tag: string, weight: number) => {
    if (!tag) return;
    if (!counts.has(tag)) order.push(tag);
    counts.set(tag, (counts.get(tag) ?? 0) + weight);
  };
  for (const entry of state.choiceLog) {
    const description = describeChoiceLog(entry, state.packId);
    for (const tag of description.tags) add(tag, entry.day === 1 ? 2 : 1);
  }
  for (const reflection of state.reflections) {
    for (const tag of reflection.tags) add(tag, 1);
  }
  return order
    .map((tag, index) => ({ tag, index, count: counts.get(tag) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.index - b.index)
    .map((entry) => entry.tag);
}

/** 4주 결산 화면과 인쇄 카드에 필요한 모든 값을 만든다. */
export function buildEnding(state: GameState): EndingReport {
  const metricReadings: MetricReading[] = METRIC_KEYS.map((metric) => ({
    metric,
    label: METRIC_LABEL[metric],
    value: state.classMetrics[metric],
    level: interpretLevel(state.classMetrics[metric]),
    reading: metricReading(metric, state.classMetrics[metric]),
  }));

  const pack = getPackById(state.packId);
  const storySentences = buildStorySentences(state);
  const choices: EndingChoice[] = state.choiceLog.map((entry) => describeChoiceLog(entry, state.packId));
  const finalReflection = pack.finalReflectionQuestions.map((question, index) => ({
    q: question,
    a: state.finalReflection[index]?.a ?? "",
  }));
  const sortedHistory = [...state.history]
    .map((item) => ({ week: item.week, metrics: cloneMetrics(item.metrics) }))
    .sort((a, b) => a.week - b.week);
  const templateCursor = new Map<string, number>();
  const timeline = buildTimeline(state, choices, sortedHistory);
  const impactPicksByWeek = new Map<number, EndingImpact>();
  for (const pick of state.impactPicks ?? []) {
    const impact = buildImpactPickForWeek(state, pick.week);
    if (impact) impactPicksByWeek.set(pick.week, impact);
  }

  return {
    className: state.className,
    seed: state.seed,
    metrics: cloneMetrics(state.classMetrics),
    initialMetrics: cloneMetrics(state.initialMetrics),
    history: sortedHistory,
    metricReadings,
    story: storySentences.join(" "),
    storySentences,
    topTags: collectTopTags(state).slice(0, 6),
    studentReflections: state.profiles.map((profile) => buildStudentReflection(state, profile, templateCursor)),
    choices,
    reflections: state.reflections.map((reflection) => ({
      week: reflection.week,
      tags: [...reflection.tags],
      memo: reflection.memo,
    })),
    finalReflection,
    timeline,
    impactPicks: [...impactPicksByWeek.values()].sort((a, b) => a.week - b.week),
    disclaimer: DISCLAIMER,
  };
}

/** 완료 운영을 지난 운영 기록에 저장할 요약으로 바꾼다. */
export function buildRunSummary(state: GameState, now: Date = new Date()): RunSummary {
  const ending = buildEnding(state);
  const cardIds = state.choiceLog.filter((entry) => entry.day === 1).map((entry) => entry.cardId);
  return {
    id: `${state.seed}-${now.getTime()}`,
    seed: state.seed,
    className: state.className,
    packId: state.packId,
    date: now.toISOString(),
    metrics: cloneMetrics(state.classMetrics),
    initialMetrics: cloneMetrics(state.initialMetrics),
    tags: ending.topTags.slice(0, 5),
    cardIds,
    history: ending.history.map((item) => ({ week: item.week, metrics: cloneMetrics(item.metrics) })),
    choices: ending.choices.map((choice) => ({ ...choice, tags: [...choice.tags] })),
    story: ending.story,
    weeklyReflectionCount: state.reflections.length,
    studentReflections: ending.studentReflections.map((item) => ({ ...item })),
  };
}
