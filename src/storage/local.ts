// localStorage 안전 래퍼. 손상된 JSON·저장 실패·저장소 없음에도 앱이 계속 동작해야 한다.
// 이전 버전 상태는 migrateGameState로 새 필드(팩 ID·예측·분기 기록·고대비)를 채워 연다.

import { DEFAULT_PACK_ID, packExists, validateCustomPack } from "../domain/packs.ts";
import { DEFAULT_SETTINGS, MAX_RUNS, STORAGE_KEYS } from "../domain/settings.ts";
import { METRIC_KEYS } from "../domain/metrics.ts";
import type {
  AppSettings,
  BackupFile,
  ContentPack,
  EndingChoice,
  GameState,
  Metrics,
  PredictionMap,
  PredictedDirection,
  RunSummary,
  StudentReflection,
  Week,
  WeekBranch,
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

export function sanitizePredictionMap(raw: unknown): PredictionMap {
  const result: PredictionMap = {};
  if (!isRecord(raw)) return result;
  for (const key of METRIC_KEYS) {
    const value = raw[key];
    if (value === "up" || value === "down" || value === "same") {
      result[key] = value as PredictedDirection;
    }
  }
  return result;
}

export function sanitizeSettings(raw: unknown): AppSettings {
  const settings: AppSettings = { ...DEFAULT_SETTINGS };
  if (!isRecord(raw)) return settings;
  if (raw.fontSize === "md" || raw.fontSize === "lg") settings.fontSize = raw.fontSize;
  if (raw.theme === "light" || raw.theme === "dark") settings.theme = raw.theme;
  if (typeof raw.reducedMotion === "boolean") settings.reducedMotion = raw.reducedMotion;
  if (raw.contrast === "default" || raw.contrast === "high") settings.contrast = raw.contrast;
  if (typeof raw.readableSpacing === "boolean") settings.readableSpacing = raw.readableSpacing;
  return settings;
}

export function loadSettings(storage: StorageLike | null = defaultStorage()): AppSettings {
  return sanitizeSettings(readJson(storage, STORAGE_KEYS.settings));
}

export function saveSettings(settings: AppSettings, storage: StorageLike | null = defaultStorage()): boolean {
  return writeJson(storage, STORAGE_KEYS.settings, sanitizeSettings(settings));
}

const PHASES = new Set(["decision", "decisionResult", "event", "eventResult", "weekSummary", "finished"]);

function normalizeWeekBranch(raw: unknown): WeekBranch | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== "string" || !isWeek(raw.week)) return null;
  if (raw.stage !== "decision" && raw.stage !== "event" && raw.stage !== "week") return null;
  if (typeof raw.stageLabel !== "string") return null;
  if (!isMetrics(raw.endMetrics) || !isMetrics(raw.deltas)) return null;
  let decision: WeekBranch["decision"] = null;
  if (raw.decision !== null && raw.decision !== undefined) {
    if (!isRecord(raw.decision)) return null;
    if (!isMetrics(raw.decision.deltas)) return null;
    if (typeof raw.decision.cardId !== "string" || typeof raw.decision.cardTitle !== "string") return null;
    if (typeof raw.decision.optionId !== "string" || typeof raw.decision.optionLabel !== "string") return null;
    const reactions = Array.isArray(raw.decision.reactions)
      ? raw.decision.reactions
          .filter((item): item is Record<string, unknown> => isRecord(item) && typeof item.studentId === "string" && typeof item.name === "string" && typeof item.text === "string")
          .map((item) => ({ studentId: String(item.studentId), name: String(item.name), text: String(item.text).slice(0, 70) }))
      : [];
    decision = {
      cardId: raw.decision.cardId,
      cardTitle: raw.decision.cardTitle,
      optionId: raw.decision.optionId,
      optionLabel: raw.decision.optionLabel,
      deltas: { ...raw.decision.deltas },
      predicted: typeof raw.decision.predicted === "string" ? raw.decision.predicted.slice(0, 60) : "",
      predictedDirections: sanitizePredictionMap(raw.decision.predictedDirections),
      reactions,
    };
  }
  const eventChoices = Array.isArray(raw.eventChoices)
    ? raw.eventChoices
        .filter((item): item is Record<string, unknown> => isRecord(item) && typeof item.cardId === "string" && typeof item.title === "string" && typeof item.optionLabel === "string" && isMetrics(item.deltas))
        .map((item) => ({
          cardId: String(item.cardId),
          title: String(item.title),
          optionLabel: String(item.optionLabel),
          deltas: { ...(item.deltas as Metrics) },
        }))
    : [];
  return {
    id: raw.id,
    week: raw.week,
    stage: raw.stage,
    stageLabel: raw.stageLabel,
    decision,
    endMetrics: { ...raw.endMetrics },
    deltas: { ...raw.deltas },
    eventChoices,
  };
}

export type MigrateStateOptions = {
  /** 백업 가져오기처럼 아직 레지스트리에 등록되지 않은 팩 ID를 허용할 때 쓴다. */
  extraPackIds?: Iterable<string>;
};

/**
 * 저장된 상태를 현재 스키마로 보완한다.
 * 기존 v1 상태에 없던 packId·predictedDirections·weekBranches는 안전한 기본값으로 채운다.
 */
export function migrateGameState(raw: unknown, options: MigrateStateOptions = {}): GameState | null {
  if (!isRecord(raw)) return null;
  if (raw.version !== 1) return null;
  if (typeof raw.seed !== "number" || !Number.isInteger(raw.seed) || raw.seed < 0 || raw.seed > 999999) return null;
  if (typeof raw.className !== "string") return null;
  if (!isWeek(raw.week)) return null;
  if (typeof raw.phase !== "string" || !PHASES.has(raw.phase)) return null;
  if (!Array.isArray(raw.students) || raw.students.length !== 8) return null;
  if (!raw.students.every((student) => isRecord(student) && typeof student.id === "string" && isMetrics(student.metrics))) return null;
  if (!Array.isArray(raw.profiles) || raw.profiles.length !== 8) return null;
  if (!isMetrics(raw.classMetrics) || !isMetrics(raw.initialMetrics)) return null;
  if (!Array.isArray(raw.history) || !Array.isArray(raw.choiceLog) || !Array.isArray(raw.reflections)) return null;
  if (typeof raw.predicted !== "string") return null;
  if (raw.pendingCardId !== null && typeof raw.pendingCardId !== "string") return null;
  if (!Array.isArray(raw.pendingEventIds) || typeof raw.eventCursor !== "number") return null;
  if (raw.currentEventId !== null && typeof raw.currentEventId !== "string") return null;
  if (!Array.isArray(raw.seatOrder) || raw.seatOrder.length !== 8) return null;
  if (!isRecord(raw.groups)) return null;
  if (!Array.isArray(raw.finalReflection) || !Array.isArray(raw.weekEvents)) return null;
  if (raw.lastDecision !== null && raw.lastDecision !== undefined && !isRecord(raw.lastDecision)) return null;
  if (raw.lastEvent !== null && raw.lastEvent !== undefined && !isRecord(raw.lastEvent)) return null;
  if (!isRecord(raw.settings)) return null;

  const extraPackIds = new Set(options.extraPackIds ?? []);
  const rawPackId = typeof raw.packId === "string" ? raw.packId : DEFAULT_PACK_ID;
  const packId = rawPackId === DEFAULT_PACK_ID || packExists(rawPackId) || extraPackIds.has(rawPackId) ? rawPackId : DEFAULT_PACK_ID;

  let snapshot: GameState | null = null;
  if (raw.weekStartSnapshot !== null && raw.weekStartSnapshot !== undefined) {
    if (!isRecord(raw.weekStartSnapshot)) return null;
    snapshot = migrateGameState({ ...raw.weekStartSnapshot, packId, weekStartSnapshot: null }, options);
    if (!snapshot) return null;
  }

  const rawStudents = raw.students as unknown[];
  const impactPicks = Array.isArray(raw.impactPicks)
    ? raw.impactPicks
        .filter(
          (item): item is { week: Week; cardId: string; studentId: string } =>
            isRecord(item) &&
            isWeek(item.week) &&
            typeof item.cardId === "string" &&
            typeof item.studentId === "string" &&
            rawStudents.some((student) => isRecord(student) && student.id === item.studentId),
        )
        .map((item) => ({ week: item.week, cardId: item.cardId, studentId: item.studentId }))
        .slice(-8)
    : [];
  const migrated: GameState = {
    ...(raw as unknown as GameState),
    version: 1 as const,
    packId,
    predictedDirections: sanitizePredictionMap(raw.predictedDirections),
    weekBranches: Array.isArray(raw.weekBranches)
      ? raw.weekBranches.map(normalizeWeekBranch).filter((branch): branch is WeekBranch => branch !== null).slice(-3)
      : [],
    impactPicks,
    weekStartSnapshot: snapshot,
  };
  return migrated;
}

export function loadState(storage: StorageLike | null = defaultStorage()): GameState | null {
  return migrateGameState(readJson(storage, STORAGE_KEYS.state));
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

function normalizeStudentReflections(raw: unknown): StudentReflection[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => isRecord(item) && typeof item.studentId === "string" && typeof item.name === "string" && typeof item.text === "string")
    .map((item) => ({ studentId: String(item.studentId), name: String(item.name).slice(0, 12), text: String(item.text).slice(0, 70) }))
    .slice(0, 8);
}

export function normalizeRunSummary(raw: unknown): RunSummary | null {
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
    packId: typeof raw.packId === "string" ? raw.packId : undefined,
    date: raw.date,
    metrics: { ...raw.metrics },
    initialMetrics: isMetrics(raw.initialMetrics) ? { ...raw.initialMetrics } : { ...raw.metrics },
    tags,
    cardIds,
    history,
    choices,
    story: typeof raw.story === "string" ? raw.story : "",
    weeklyReflectionCount: typeof raw.weeklyReflectionCount === "number" ? raw.weeklyReflectionCount : 0,
    studentReflections: normalizeStudentReflections(raw.studentReflections),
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

/** 저장된 사용자 팩(교사용 편집기)을 읽는다. 손상되거나 기본 팩과 충돌하는 항목은 버린다. */
export function loadStoredCustomPacks(storage: StorageLike | null = defaultStorage()): ContentPack[] {
  const raw = readJson(storage, STORAGE_KEYS.packs);
  if (!Array.isArray(raw)) return [];
  const result: ContentPack[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const checked = validateCustomPack(item);
    if (!checked.ok || !checked.pack || seen.has(checked.pack.packId)) continue;
    seen.add(checked.pack.packId);
    result.push(checked.pack);
    if (result.length >= 12) break;
  }
  return result;
}

export function saveStoredCustomPacks(packs: readonly ContentPack[], storage: StorageLike | null = defaultStorage()): boolean {
  const valid = packs
    .map((pack) => validateCustomPack(pack))
    .filter((checked): checked is { ok: true; errors: string[]; pack: ContentPack } => checked.ok && Boolean(checked.pack))
    .map((checked) => checked.pack)
    .slice(0, 12);
  return writeJson(storage, STORAGE_KEYS.packs, valid);
}

const MAX_BACKUP_CHARS = 3_000_000;

export function buildBackup(
  state: GameState | null,
  runs: readonly RunSummary[],
  settings: AppSettings,
  packs: readonly ContentPack[],
  now: Date = new Date(),
): BackupFile {
  return {
    app: "classroom-sim",
    version: 1,
    exportedAt: now.toISOString(),
    state: state ? structuredClone(state) : null,
    runs: runs.slice(0, MAX_RUNS).map((run) => structuredClone(run)),
    settings: sanitizeSettings(settings),
    packs: packs.slice(0, 12).map((pack) => structuredClone(pack)),
  };
}

export type BackupValidation = { ok: boolean; errors: string[]; backup?: BackupFile };

/** 백업 JSON을 검증하고 정규화된 BackupFile을 돌려준다. */
export function validateBackup(raw: unknown): BackupValidation {
  const errors: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ["백업 파일은 JSON 객체여야 합니다."] };
  if (raw.app !== "classroom-sim") errors.push("이 앱의 백업 파일이 아닙니다. (app 값이 classroom-sim이어야 합니다.)");
  if (raw.version !== 1) errors.push("지원하지 않는 백업 버전입니다.");
  try {
    if (JSON.stringify(raw).length > MAX_BACKUP_CHARS) errors.push("백업 파일이 너무 큽니다. (최대 3MB)");
  } catch {
    errors.push("백업 파일을 읽을 수 없습니다.");
    return { ok: false, errors };
  }

  const packs: ContentPack[] = [];
  if (raw.packs !== undefined && raw.packs !== null) {
    if (!Array.isArray(raw.packs)) {
      errors.push("packs는 배열이어야 합니다.");
    } else {
      raw.packs.forEach((item, index) => {
        const checked = validateCustomPack(item);
        if (!checked.ok || !checked.pack) {
          errors.push(`packs[${index}]: ${checked.errors[0] ?? "사용자 팩이 올바르지 않습니다."}`);
        } else {
          packs.push(checked.pack);
        }
      });
    }
  }
  const extraPackIds = new Set(packs.map((pack) => pack.packId));

  let state: GameState | null = null;
  if (raw.state !== null && raw.state !== undefined) {
    const migrated = migrateGameState(raw.state, { extraPackIds });
    if (!migrated) errors.push("진행 상태 데이터가 손상되었거나 형식이 맞지 않습니다.");
    else state = migrated;
  }

  const runs: RunSummary[] = [];
  if (raw.runs !== undefined && raw.runs !== null) {
    if (!Array.isArray(raw.runs)) {
      errors.push("runs는 배열이어야 합니다.");
    } else {
      raw.runs.forEach((item, index) => {
        const normalized = normalizeRunSummary(item);
        if (!normalized) errors.push(`runs[${index}]: 운영 기록 형식이 올바르지 않습니다.`);
        else runs.push(normalized);
      });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors: [],
    backup: {
      app: "classroom-sim",
      version: 1,
      exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : new Date().toISOString(),
      state,
      runs: runs.slice(0, MAX_RUNS),
      settings: sanitizeSettings(raw.settings),
      packs,
    },
  };
}

/** 마지막으로 백업 파일을 내보낸 시각(ISO)을 읽는다. 없거나 손상되면 null. */
export function loadLastBackupAt(storage: StorageLike | null = defaultStorage()): string | null {
  const raw = readJson(storage, STORAGE_KEYS.lastBackupAt);
  if (typeof raw !== "string") return null;
  return Number.isNaN(new Date(raw).getTime()) ? null : raw;
}

export function saveLastBackupAt(iso: string, storage: StorageLike | null = defaultStorage()): boolean {
  if (Number.isNaN(new Date(iso).getTime())) return false;
  return writeJson(storage, STORAGE_KEYS.lastBackupAt, iso);
}

/** 수업 관찰 메모(자유 텍스트, 최대 5000자)를 읽는다. 줄바꿈은 유지한다. */
export function loadLessonNotes(storage: StorageLike | null = defaultStorage()): string {
  const raw = readJson(storage, STORAGE_KEYS.lessonNotes);
  if (typeof raw !== "string") return "";
  return raw.slice(0, 5000);
}

export function saveLessonNotes(text: string, storage: StorageLike | null = defaultStorage()): boolean {
  if (typeof text !== "string") return false;
  const cleaned = text.replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ").slice(0, 5000);
  return writeJson(storage, STORAGE_KEYS.lessonNotes, cleaned);
}

/** 이 앱이 localStorage에 저장한 알려진 키들의 대략적인 용량(UTF-8 바이트). */
export function measureStorageUsage(storage: StorageLike | null = defaultStorage()): number {
  if (!storage) return 0;
  const encoder = new TextEncoder();
  let total = 0;
  for (const key of Object.values(STORAGE_KEYS)) {
    try {
      const value = storage.getItem(key);
      if (value === null) continue;
      total += encoder.encode(key).length + encoder.encode(value).length;
    } catch {
      // 접근 불가한 저장소는 0으로 센다.
    }
  }
  return total;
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
