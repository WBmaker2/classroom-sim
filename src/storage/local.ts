// localStorage 안전 래퍼. 손상된 JSON·저장 실패·저장소 없음에도 앱이 계속 동작해야 한다.

import { DEFAULT_SETTINGS, MAX_RUNS, STORAGE_KEYS } from "../domain/settings.ts";
import { METRIC_KEYS } from "../domain/metrics.ts";
import type {
  AppSettings,
  EndingChoice,
  GameState,
  Metrics,
  RunSummary,
  Week,
} from "../domain/types.ts";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    // 사생활 보호 모드 등에서 localStorage 접근이 막힐 수 있다.
  }
  return null;
}

export function getDefaultStorage(): StorageLike | null {
  return defaultStorage();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readJson(storage: StorageLike | null, key: string): unknown {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJson(storage: StorageLike | null, key: string, value: unknown): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** 제어문자를 공백으로 바꾸고 앞뒤 공백을 정리한 뒤 maxLength에서 자른다. */
export function sanitizeInput(value: unknown, maxLength: number): string {
  if (typeof value !== "string" || maxLength <= 0) return "";
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength)
    .trim();
}

function isMetrics(value: unknown): value is Metrics {
  if (!isRecord(value)) return false;
  return METRIC_KEYS.every((key) => {
    const metric = value[key];
    return typeof metric === "number" && Number.isFinite(metric) && metric >= 0 && metric <= 100;
  });
}

function isWeek(value: unknown): value is Week {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

export function sanitizeSettings(raw: unknown): AppSettings {
  const settings: AppSettings = { ...DEFAULT_SETTINGS };
  if (!isRecord(raw)) return settings;
  if (raw.fontSize === "md" || raw.fontSize === "lg") settings.fontSize = raw.fontSize;
  if (raw.theme === "light" || raw.theme === "dark") settings.theme = raw.theme;
  if (typeof raw.reducedMotion === "boolean") settings.reducedMotion = raw.reducedMotion;
  return settings;
}

export function loadSettings(storage: StorageLike | null = defaultStorage()): AppSettings {
  return sanitizeSettings(readJson(storage, STORAGE_KEYS.settings));
}

export function saveSettings(settings: AppSettings, storage: StorageLike | null = defaultStorage()): boolean {
  return writeJson(storage, STORAGE_KEYS.settings, sanitizeSettings(settings));
}

const PHASES = new Set(["decision", "decisionResult", "event", "eventResult", "weekSummary", "finished"]);

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  if (value.version !== 1) return false;
  if (typeof value.seed !== "number" || !Number.isInteger(value.seed) || value.seed < 0 || value.seed > 999999) return false;
  if (typeof value.className !== "string") return false;
  if (!isWeek(value.week)) return false;
  if (typeof value.phase !== "string" || !PHASES.has(value.phase)) return false;
  if (!Array.isArray(value.students) || value.students.length !== 8) return false;
  if (!value.students.every((student) => isRecord(student) && typeof student.id === "string" && isMetrics(student.metrics))) return false;
  if (!Array.isArray(value.profiles) || value.profiles.length !== 8) return false;
  if (!isMetrics(value.classMetrics) || !isMetrics(value.initialMetrics)) return false;
  if (!Array.isArray(value.history) || !Array.isArray(value.choiceLog) || !Array.isArray(value.reflections)) return false;
  if (typeof value.predicted !== "string") return false;
  if (value.pendingCardId !== null && typeof value.pendingCardId !== "string") return false;
  if (!Array.isArray(value.pendingEventIds) || typeof value.eventCursor !== "number") return false;
  if (value.currentEventId !== null && typeof value.currentEventId !== "string") return false;
  if (!Array.isArray(value.seatOrder) || value.seatOrder.length !== 8) return false;
  if (!isRecord(value.groups)) return false;
  if (!Array.isArray(value.finalReflection) || !Array.isArray(value.weekEvents)) return false;
  if (value.weekStartSnapshot !== null && !isRecord(value.weekStartSnapshot)) return false;
  if (!isRecord(value.settings)) return false;
  return true;
}

export function loadState(storage: StorageLike | null = defaultStorage()): GameState | null {
  const raw = readJson(storage, STORAGE_KEYS.state);
  return isGameState(raw) ? raw : null;
}

export function saveState(state: GameState, storage: StorageLike | null = defaultStorage()): boolean {
  return writeJson(storage, STORAGE_KEYS.state, state);
}

export function clearState(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEYS.state);
  } catch {
    // 무시: 저장소 접근 불가 시 앱은 메모리 상태로 계속 동작한다.
  }
}

function normalizeEndingChoice(raw: unknown): EndingChoice | null {
  if (!isRecord(raw)) return null;
  if (!isWeek(raw.week) || typeof raw.day !== "number" || typeof raw.cardId !== "string") return null;
  if (typeof raw.cardTitle !== "string" || typeof raw.optionId !== "string" || typeof raw.optionLabel !== "string") return null;
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((tag): tag is string => typeof tag === "string") : [];
  return {
    week: raw.week,
    day: raw.day,
    cardId: raw.cardId,
    cardTitle: raw.cardTitle,
    optionId: raw.optionId,
    optionLabel: raw.optionLabel,
    tags,
  };
}

function normalizeRunSummary(raw: unknown): RunSummary | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== "string" || raw.id.trim() === "") return null;
  if (typeof raw.seed !== "number" || !Number.isInteger(raw.seed) || raw.seed < 0 || raw.seed > 999999) return null;
  if (typeof raw.className !== "string" || typeof raw.date !== "string") return null;
  if (!isMetrics(raw.metrics)) return null;
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((tag): tag is string => typeof tag === "string") : [];
  const cardIds = Array.isArray(raw.cardIds) ? raw.cardIds.filter((id): id is string => typeof id === "string") : [];
  const history = Array.isArray(raw.history)
    ? raw.history
        .filter((item): item is { week: Week; metrics: Metrics } => isRecord(item) && isWeek(item.week) && isMetrics(item.metrics))
        .map((item) => ({ week: item.week, metrics: { ...item.metrics } }))
    : [];
  const choices = Array.isArray(raw.choices)
    ? raw.choices.map(normalizeEndingChoice).filter((choice): choice is EndingChoice => choice !== null)
    : [];
  return {
    id: raw.id,
    seed: raw.seed,
    className: raw.className,
    date: raw.date,
    metrics: { ...raw.metrics },
    initialMetrics: isMetrics(raw.initialMetrics) ? { ...raw.initialMetrics } : { ...raw.metrics },
    tags,
    cardIds,
    history,
    choices,
    story: typeof raw.story === "string" ? raw.story : "",
    weeklyReflectionCount: typeof raw.weeklyReflectionCount === "number" ? raw.weeklyReflectionCount : 0,
  };
}

export function loadRuns(storage: StorageLike | null = defaultStorage()): RunSummary[] {
  const raw = readJson(storage, STORAGE_KEYS.runs);
  if (!Array.isArray(raw)) return [];
  const normalized = raw.map(normalizeRunSummary).filter((run): run is RunSummary => run !== null);
  return normalized.slice(0, MAX_RUNS);
}

export function saveRunList(runs: RunSummary[], storage: StorageLike | null = defaultStorage()): boolean {
  return writeJson(storage, STORAGE_KEYS.runs, runs.slice(0, MAX_RUNS));
}

/** 새 완료 요약을 맨 앞에 넣고 최대 3개로 유지한다. */
export function addRun(run: RunSummary, storage: StorageLike | null = defaultStorage()): RunSummary[] {
  const normalized = normalizeRunSummary(run);
  const existing = loadRuns(storage);
  if (!normalized) return existing;
  const next = [normalized, ...existing].slice(0, MAX_RUNS);
  saveRunList(next, storage);
  return next;
}

export function deleteRunById(id: string, storage: StorageLike | null = defaultStorage()): RunSummary[] {
  const next = loadRuns(storage).filter((run) => run.id !== id);
  saveRunList(next, storage);
  return next;
}

export function clearAllData(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  for (const key of Object.values(STORAGE_KEYS)) {
    try {
      storage.removeItem(key);
    } catch {
      // 무시
    }
  }
}
