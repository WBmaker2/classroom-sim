// 오프라인 교실 비교: 학생 결과 공유 파일·QR 토큰(압축)과 반 전체 집계.

import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { describeChoiceLog } from "./content.ts";
import { METRIC_KEYS, makeMetrics, roundHalfAwayFromZero } from "./metrics.ts";
import { DEFAULT_PACK_ID, packExists } from "./packs.ts";
import { buildRunSummary } from "./reflection.ts";
import type { EndingChoice, GameState, MetricKey, Metrics, RunSummary, SharedResult, Week } from "./types.ts";

const TOKEN_PREFIX = "CSIM1:";
const MAX_TOKEN_CHARS = 12000;

export function buildSharedResult(state: GameState, now: Date = new Date()): SharedResult {
  const run = buildRunSummary(state, now);
  return {
    kind: "classroom-sim-result",
    version: 1,
    id: run.id,
    seed: run.seed,
    packId: run.packId ?? state.packId ?? DEFAULT_PACK_ID,
    className: run.className,
    date: run.date,
    metrics: { ...run.metrics },
    initialMetrics: { ...run.initialMetrics },
    tags: [...run.tags],
    history: run.history.map((item) => ({ week: item.week, metrics: { ...item.metrics } })),
    choices: run.choices.map((choice) => ({ ...choice, tags: [...choice.tags] })),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMetrics(value: unknown): value is Metrics {
  if (!isRecord(value)) return false;
  return METRIC_KEYS.every((key) => typeof value[key] === "number" && Number.isFinite(value[key]) && (value[key] as number) >= 0 && (value[key] as number) <= 100);
}

function isWeek(value: unknown): value is Week {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

function normalizeChoice(raw: unknown): EndingChoice | null {
  if (!isRecord(raw)) return null;
  if (!isWeek(raw.week) || typeof raw.day !== "number" || typeof raw.cardId !== "string") return null;
  if (typeof raw.cardTitle !== "string" || typeof raw.optionId !== "string" || typeof raw.optionLabel !== "string") return null;
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 6) : [];
  return {
    week: raw.week,
    day: Math.max(1, Math.min(5, Math.trunc(raw.day))),
    cardId: raw.cardId.slice(0, 60),
    cardTitle: raw.cardTitle.slice(0, 60),
    optionId: raw.optionId.slice(0, 60),
    optionLabel: raw.optionLabel.slice(0, 80),
    tags,
  };
}

/** 결과 공유 파일(JSON)을 검증하고 정규화한다. 잘못된 값이면 null. */
export function validateSharedResult(raw: unknown): SharedResult | null {
  if (!isRecord(raw)) return null;
  if (raw.kind !== "classroom-sim-result" || raw.version !== 1) return null;
  if (typeof raw.id !== "string" || raw.id.trim() === "" || raw.id.length > 80) return null;
  if (typeof raw.seed !== "number" || !Number.isInteger(raw.seed) || raw.seed < 0 || raw.seed > 999999) return null;
  if (!isMetrics(raw.metrics)) return null;
  if (typeof raw.className !== "string" || typeof raw.date !== "string") return null;
  const packId = typeof raw.packId === "string" ? raw.packId : DEFAULT_PACK_ID;
  const cleanClassName = raw.className.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 24) || "우리 반";
  const cleanPackId = packExists(packId) ? packId : DEFAULT_PACK_ID;
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((tag): tag is string => typeof tag === "string").map((tag) => tag.slice(0, 20)).slice(0, 8) : [];
  const history = Array.isArray(raw.history)
    ? raw.history
        .filter((item): item is { week: Week; metrics: Metrics } => isRecord(item) && isWeek(item.week) && isMetrics(item.metrics))
        .map((item) => ({ week: item.week, metrics: { ...item.metrics } }))
        .sort((a, b) => a.week - b.week)
        .slice(0, 4)
    : [];
  const choices = Array.isArray(raw.choices)
    ? raw.choices.map(normalizeChoice).filter((choice): choice is EndingChoice => choice !== null).slice(0, 24)
    : [];
  const date = Number.isNaN(new Date(raw.date).getTime()) ? new Date().toISOString() : raw.date;
  return {
    kind: "classroom-sim-result",
    version: 1,
    id: raw.id.slice(0, 80),
    seed: raw.seed,
    packId: cleanPackId,
    className: cleanClassName,
    date,
    metrics: { ...raw.metrics },
    initialMetrics: isMetrics(raw.initialMetrics) ? { ...raw.initialMetrics } : { ...raw.metrics },
    tags,
    history,
    choices,
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(text: string): Uint8Array {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** 결과를 압축해 QR 코드용 토큰으로 만든다. */
export function encodeResultToken(result: SharedResult): string {
  const normalized = validateSharedResult(result);
  if (!normalized) throw new Error("공유할 결과가 올바르지 않습니다.");
  // QR에 넣을 때는 id·날짜를 그대로 두되 압축해 크기를 줄인다.
  const payload = JSON.stringify(normalized);
  const compressed = deflateSync(strToU8(payload), { level: 9 });
  return TOKEN_PREFIX + bytesToBase64Url(compressed);
}

/** QR 토큰 문자열을 결과로 되돌린다. 손상되었거나 형식이 다르면 null. */
export function decodeResultToken(token: string): SharedResult | null {
  if (typeof token !== "string") return null;
  const cleaned = token.trim();
  if (!cleaned.startsWith(TOKEN_PREFIX) || cleaned.length > MAX_TOKEN_CHARS) return null;
  try {
    const bytes = base64UrlToBytes(cleaned.slice(TOKEN_PREFIX.length));
    const inflated = inflateSync(bytes);
    const parsed = JSON.parse(strFromU8(inflated)) as unknown;
    return validateSharedResult(parsed);
  } catch {
    return null;
  }
}

/** 결과 파일에서 RunSummary 형태로 변환한다. (기존 비교 보드·기록 UI와 호환) */
export function sharedResultToRunSummary(result: SharedResult): RunSummary {
  return {
    id: `shared-${result.id}`,
    seed: result.seed,
    className: result.className,
    packId: result.packId,
    date: result.date,
    metrics: { ...result.metrics },
    initialMetrics: { ...result.initialMetrics },
    tags: [...result.tags],
    cardIds: result.choices.filter((choice) => choice.day === 1).map((choice) => choice.cardId),
    history: result.history.map((item) => ({ week: item.week, metrics: { ...item.metrics } })),
    choices: result.choices.map((choice) => ({ ...choice, tags: [...choice.tags] })),
    story: "",
    weeklyReflectionCount: 0,
    studentReflections: [],
  };
}

/** 같은 운영을 두 번 불러왔을 때를 대비한 중복 판별 키. (결과 내용이 같으면 다시 내보내도 같은 키) */
export function sharedResultSignature(result: SharedResult): string {
  const choiceKeys = result.choices.map((choice) => `${choice.week}.${choice.day}.${choice.cardId}.${choice.optionId}`).join(",");
  const metricKey = METRIC_KEYS.map((key) => result.metrics[key]).join(".");
  return [result.seed, result.packId, result.className, metricKey, choiceKeys].join("|");
}

/** 기존 목록에 새 결과를 합치고 중복을 제거한다. */
export function mergeSharedResults(existing: readonly SharedResult[], incoming: readonly SharedResult[]): { results: SharedResult[]; added: number; duplicates: number } {
  const signatures = new Set(existing.map(sharedResultSignature));
  const results = [...existing];
  let added = 0;
  let duplicates = 0;
  for (const item of incoming) {
    const signature = sharedResultSignature(item);
    if (signatures.has(signature)) {
      duplicates += 1;
      continue;
    }
    signatures.add(signature);
    results.push(item);
    added += 1;
  }
  return { results, added, duplicates };
}

export type AggregateMetric = { metric: MetricKey; average: number; min: number; max: number };
export type AggregateOption = { optionId: string; optionLabel: string; count: number; ratio: number };
export type AggregateCard = {
  key: string;
  week: Week;
  day: number;
  cardId: string;
  cardTitle: string;
  total: number;
  options: AggregateOption[];
  split: boolean;
};
export type ClassroomAggregate = {
  count: number;
  seeds: number[];
  packIds: string[];
  metrics: AggregateMetric[];
  weekly: { week: Week; count: number; metrics: Metrics | null }[];
  cards: AggregateCard[];
  splitCards: AggregateCard[];
};

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return roundHalfAwayFromZero(values.reduce((sum, value) => sum + value, 0) / values.length);
}

/** 불러온 결과들을 반 전체 요약으로 집계한다. 점수 순위·개인 평가는 만들지 않는다. */
export function aggregateClassroomResults(results: readonly SharedResult[]): ClassroomAggregate {
  const unique = mergeSharedResults([], results).results;
  const seeds = [...new Set(unique.map((result) => result.seed))].sort((a, b) => a - b);
  const packIds = [...new Set(unique.map((result) => result.packId))];

  const metrics: AggregateMetric[] = METRIC_KEYS.map((metric) => {
    const values = unique.map((result) => result.metrics[metric]);
    return {
      metric,
      average: average(values),
      min: values.length ? Math.min(...values) : 0,
      max: values.length ? Math.max(...values) : 0,
    };
  });

  const weekly = ([1, 2, 3, 4] as Week[]).map((week) => {
    const weekMetrics = unique.map((result) => result.history.find((item) => item.week === week)?.metrics).filter((item): item is Metrics => Boolean(item));
    if (weekMetrics.length === 0) return { week, count: 0, metrics: null };
    return {
      week,
      count: weekMetrics.length,
      metrics: makeMetrics(
        average(weekMetrics.map((item) => item.participation)),
        average(weekMetrics.map((item) => item.safety)),
        average(weekMetrics.map((item) => item.fairness)),
        average(weekMetrics.map((item) => item.responsibility)),
      ),
    };
  });

  const cardMap = new Map<string, { week: Week; day: number; cardId: string; cardTitle: string; options: Map<string, { optionId: string; optionLabel: string; count: number }> }>();
  for (const result of unique) {
    for (const choice of result.choices) {
      const key = `${choice.week}-${choice.day}-${choice.cardId}`;
      let entry = cardMap.get(key);
      if (!entry) {
        entry = { week: choice.week, day: choice.day, cardId: choice.cardId, cardTitle: choice.cardTitle, options: new Map() };
        cardMap.set(key, entry);
      }
      const option = entry.options.get(choice.optionId) ?? { optionId: choice.optionId, optionLabel: choice.optionLabel, count: 0 };
      option.count += 1;
      entry.options.set(choice.optionId, option);
    }
  }
  const cards: AggregateCard[] = [...cardMap.entries()]
    .map(([key, entry]) => {
      const total = [...entry.options.values()].reduce((sum, option) => sum + option.count, 0);
      const options = [...entry.options.values()]
        .map((option) => ({ ...option, ratio: total > 0 ? Math.round((option.count / total) * 100) / 100 : 0 }))
        .sort((a, b) => b.count - a.count || a.optionLabel.localeCompare(b.optionLabel, "ko"));
      return { key, week: entry.week, day: entry.day, cardId: entry.cardId, cardTitle: entry.cardTitle, total, options, split: options.length > 1 };
    })
    .sort((a, b) => a.week - b.week || a.day - b.day || a.cardTitle.localeCompare(b.cardTitle, "ko"));
  const splitCards = cards.filter((card) => card.split);

  return { count: unique.length, seeds, packIds, metrics, weekly, cards, splitCards };
}

/** 결과 파일을 불러왔을 때 카드 제목 보강 등에 쓰는 도우미: 선택 로그 라벨을 팩 기준으로 다시 읽는다. */
export function describeSharedChoice(result: SharedResult, choice: EndingChoice): string {
  return describeChoiceLog({ week: choice.week, day: choice.day, cardId: choice.cardId, optionId: choice.optionId }, result.packId).optionLabel;
}
