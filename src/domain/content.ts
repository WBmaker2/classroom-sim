// 콘텐츠 조회·사건 순서·선택 라벨 해석. 순수 함수만 둔다.

import { CONTENT_PACK } from "../data/content.ts";
import { DECISION_CARDS } from "../data/decision-cards.ts";
import { EVENT_CARDS } from "../data/event-cards.ts";
import { rngFromSeed, shuffle } from "./rng.ts";
import { createInitialState } from "./students.ts";
import { DEFAULT_SETTINGS } from "./settings.ts";
import type {
  AppSettings,
  ChoiceLogEntry,
  DecisionCard,
  DecisionOption,
  EventCard,
  GameState,
  Week,
} from "./types.ts";

export type ResolvedEvent = {
  situation: string;
  question: string | undefined;
  options: DecisionOption[];
  variantTag: string | null;
};

/** 사건은 화요일(day 2)과 목요일(day 4)에 하나씩 열린다. */
export const EVENT_DAYS = [2, 4] as const;

export function getWeekTheme(week: Week): string {
  const themes: Record<Week, string> = {
    1: "우리 반의 첫 규칙",
    2: "모둠과 갈등",
    3: "행사와 예산",
    4: "마무리와 평가",
  };
  return themes[week];
}

export function getDecisionCardsForWeek(week: Week): DecisionCard[] {
  return DECISION_CARDS.filter((card) => card.week === week);
}

export function getDecisionCardForWeek(week: Week, index = 0): DecisionCard {
  const cards = getDecisionCardsForWeek(week);
  const card = cards[index] ?? cards[0];
  if (!card) throw new Error(`${week}주차 의사결정 카드가 없습니다.`);
  return card;
}

export function getDecisionCardById(cardId: string): DecisionCard | undefined {
  return DECISION_CARDS.find((card) => card.id === cardId);
}

export function getEventCardsForWeek(week: Week): EventCard[] {
  return EVENT_CARDS.filter((card) => card.week === week);
}

export function getEventCardById(cardId: string): EventCard | undefined {
  return EVENT_CARDS.find((card) => card.id === cardId);
}

/** 시드로 그 주 사건 2장의 순서를 정한다. 같은 시드면 언제나 같은 순서다. */
export function getWeekEventOrder(seed: number, week: Week): string[] {
  const events = getEventCardsForWeek(week);
  const rng = rngFromSeed(`events:${seed}:${week}`);
  return shuffle(events, rng.next).map((event) => event.id);
}

export function getWeekDecisionTags(state: Pick<GameState, "lastDecision">): string[] {
  if (!state.lastDecision) return [];
  const card = getDecisionCardById(state.lastDecision.cardId);
  const option = card?.options.find((o) => o.id === state.lastDecision!.optionId);
  return option ? [...option.tags] : [];
}

/** 그 주 월요일 결정 태그와 맞는 변형을 고른다. 없으면 기본 상황·선택지를 쓴다. */
export function resolveEvent(event: EventCard, weekTags: readonly string[]): ResolvedEvent {
  const variant = event.variants?.find((v) => weekTags.includes(v.whenTag));
  const options = variant?.options ?? event.options;
  return {
    situation: variant?.situation ?? event.situation,
    question: variant?.question ?? event.question,
    options,
    variantTag: variant?.whenTag ?? null,
  };
}

/** 사건 카드의 선택지 id로 라벨을 찾는다. 변형 선택지도 함께 살핀다. */
export function getEventOptionById(event: EventCard, optionId: string, variantTag?: string | null): DecisionOption | undefined {
  const variant = variantTag ? event.variants?.find((v) => v.whenTag === variantTag) : undefined;
  const resolvedOptions = variant?.options ?? event.options;
  const found = resolvedOptions.find((o) => o.id === optionId);
  if (found) return found;
  for (const fallbackVariant of event.variants ?? []) {
    const fallback = fallbackVariant.options?.find((o) => o.id === optionId);
    if (fallback) return fallback;
  }
  return event.options.find((o) => o.id === optionId);
}

export function getDecisionOptionById(card: DecisionCard, optionId: string): DecisionOption | undefined {
  return card.options.find((option) => option.id === optionId);
}

export function getEventDayNumber(cursor: number): number {
  return EVENT_DAYS[cursor] ?? 2 + cursor * 2;
}

export function getEventDayLabel(cursor: number): string {
  return cursor === 0 ? "화요일" : "목요일";
}

export function getDayLabel(day: number): string {
  switch (day) {
    case 1:
      return "월요일";
    case 2:
      return "화요일";
    case 3:
      return "수요일";
    case 4:
      return "목요일";
    case 5:
      return "금요일";
    default:
      return `${day}일차`;
  }
}

/** choiceLog 항목을 화면·기록용 제목·선택 라벨·태그로 바꾼다. */
export function describeChoiceLog(entry: ChoiceLogEntry): {
  week: Week;
  day: number;
  cardId: string;
  cardTitle: string;
  optionId: string;
  optionLabel: string;
  tags: string[];
} {
  const decision = getDecisionCardById(entry.cardId);
  if (decision) {
    const option = getDecisionOptionById(decision, entry.optionId);
    return {
      week: entry.week,
      day: entry.day,
      cardId: entry.cardId,
      cardTitle: decision.title,
      optionId: entry.optionId,
      optionLabel: option?.label ?? entry.optionId,
      tags: option ? [...option.tags] : [],
    };
  }
  const event = getEventCardById(entry.cardId);
  if (event) {
    const option = getEventOptionById(event, entry.optionId);
    return {
      week: entry.week,
      day: entry.day,
      cardId: entry.cardId,
      cardTitle: event.title,
      optionId: entry.optionId,
      optionLabel: option?.label ?? entry.optionId,
      tags: option ? [...option.tags] : [],
    };
  }
  return {
    week: entry.week,
    day: entry.day,
    cardId: entry.cardId,
    cardTitle: entry.cardId,
    optionId: entry.optionId,
    optionLabel: entry.optionId,
    tags: [],
  };
}

/** 새 게임 상태. 1주차 첫 의사결정 카드를 예약한다. */
export function createGame(seed: number, className: string, settings: AppSettings = DEFAULT_SETTINGS): GameState {
  return createInitialState(seed, className, getDecisionCardForWeek(1, 0).id, settings);
}

/** 콘텐츠 팩(검증용). */
export { CONTENT_PACK };
