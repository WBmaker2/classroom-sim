// 앱 상태 저장소: 현재 게임·설정·지난 운영 기록·사용자 팩을 들고 localStorage에 자동 저장한다.

import { createGame, getDecisionCardById, getEventCardById } from "../domain/content.ts";
import {
  advanceFromEventResult,
  applyDecision as applyDecisionEngine,
  applyEvent as applyEventEngine,
  beginEvents as beginEventsEngine,
  completeWeek as completeWeekEngine,
  redoWeek as redoWeekEngine,
} from "../domain/engine.ts";
import {
  DEFAULT_PACK_ID,
  getCustomPacks as getRegisteredCustomPacks,
  getPackById,
  registerCustomPacks,
  validateCustomPack,
} from "../domain/packs.ts";
import { buildRunSummary } from "../domain/reflection.ts";
import { DEFAULT_SETTINGS } from "../domain/settings.ts";
import type { AppSettings, BackupFile, ContentPack, DecisionResult, GameState, PredictionMap, RunSummary } from "../domain/types.ts";
import {
  addRun,
  buildBackup,
  clearAllData as clearAllDataStorage,
  clearState,
  deleteRunById,
  getDefaultStorage,
  loadLastBackupAt,
  loadRuns,
  loadSettings,
  loadState,
  loadStoredCustomPacks,
  measureStorageUsage,
  sanitizeInput,
  sanitizePredictionMap,
  sanitizeSettings,
  saveLastBackupAt,
  saveRunList,
  saveSettings,
  saveState,
  saveStoredCustomPacks,
  validateBackup,
  type StorageLike,
} from "../storage/local.ts";

export type Store = ReturnType<typeof createStore>;
export type PackActionResult = { ok: boolean; errors: string[]; pack?: ContentPack };
export type BackupImportResult = { ok: boolean; errors: string[] };

/** 설정을 문서 루트의 data 속성으로 반영한다. CSS가 테마·글자 크기·모션·고대비를 바꾼다. */
export function applySettingsToDocument(
  settings: AppSettings,
  doc: Document | null = typeof document !== "undefined" ? document : null,
): void {
  if (!doc) return;
  const root = doc.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.fontSize = settings.fontSize;
  root.dataset.reducedMotion = settings.reducedMotion ? "true" : "false";
  root.dataset.contrast = settings.contrast;
  root.dataset.readableSpacing = settings.readableSpacing ? "true" : "false";
}

export function createStore(storage: StorageLike | null | undefined = undefined) {
  const resolvedStorage: StorageLike | null = storage === undefined ? getDefaultStorage() : storage;

  // 저장된 사용자 팩을 먼저 레지스트리에 올려야 상태의 packId를 해석할 수 있다.
  registerCustomPacks(loadStoredCustomPacks(resolvedStorage));

  let settings: AppSettings = loadSettings(resolvedStorage);
  let runs: RunSummary[] = loadRuns(resolvedStorage);
  let game: GameState | null = loadState(resolvedStorage);
  if (game) game = { ...game, settings: { ...settings } };
  applySettingsToDocument(settings);

  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };
  const persistGame = () => {
    if (game) saveState({ ...game, settings: { ...settings } }, resolvedStorage);
  };
  const requireGame = (): GameState => {
    if (!game) throw new Error("진행 중인 학급이 없습니다.");
    return game;
  };

  const store = {
    getGame(): GameState | null {
      return game;
    },
    getSettings(): AppSettings {
      return { ...settings };
    },
    getRuns(): RunSummary[] {
      return runs;
    },
    getCustomPacks(): ContentPack[] {
      return getRegisteredCustomPacks();
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    startNewGame(seed: number, className: string, packId: string = DEFAULT_PACK_ID): GameState {
      const next = createGame(seed, className, settings, packId);
      game = next;
      persistGame();
      notify();
      return game;
    },
    startFromRun(run: Pick<RunSummary, "seed" | "className" | "packId">): GameState {
      return store.startNewGame(run.seed, run.className, run.packId ?? DEFAULT_PACK_ID);
    },
    applyDecision(cardId: string, optionId: string, predicted = "", directions: PredictionMap = {}): DecisionResult {
      const current = requireGame();
      const card = getDecisionCardById(cardId, current.packId);
      if (!card) throw new Error(`의사결정 카드 '${cardId}'를 찾을 수 없습니다.`);
      const prepared: GameState = {
        ...current,
        predicted: sanitizeInput(predicted, 60),
        predictedDirections: sanitizePredictionMap(directions),
      };
      const { state, result } = applyDecisionEngine(prepared, card, optionId);
      game = { ...state, settings: { ...settings } };
      persistGame();
      notify();
      return result;
    },
    beginEvents(): void {
      const current = requireGame();
      game = { ...beginEventsEngine(current), settings: { ...settings } };
      persistGame();
      notify();
    },
    applyEvent(eventId: string, optionId?: string): DecisionResult {
      const current = requireGame();
      const event = getEventCardById(eventId, current.packId);
      if (!event) throw new Error(`사건 카드 '${eventId}'를 찾을 수 없습니다.`);
      const { state, result } = applyEventEngine(current, event, optionId);
      game = { ...state, settings: { ...settings } };
      persistGame();
      notify();
      return result;
    },
    advanceEvent(): void {
      const current = requireGame();
      game = { ...advanceFromEventResult(current), settings: { ...settings } };
      persistGame();
      notify();
    },
    completeWeek(reflection: { tags: string[]; memo: string }): void {
      const current = requireGame();
      const previousPhase = current.phase;
      const next = completeWeekEngine(current, reflection);
      game = { ...next, settings: { ...settings } };
      if (game.phase === "finished" && previousPhase !== "finished") {
        let summary = buildRunSummary(game, new Date());
        if (runs.some((run) => run.id === summary.id)) {
          summary = { ...summary, id: `${summary.id}-${runs.length + 1}` };
        }
        runs = addRun(summary, resolvedStorage);
      }
      persistGame();
      notify();
    },
    redoWeek(): void {
      const current = requireGame();
      game = { ...redoWeekEngine(current), settings: { ...settings } };
      persistGame();
      notify();
    },
    restartFromScratch(): void {
      game = null;
      clearState(resolvedStorage);
      notify();
    },
    updateFinalReflection(index: number, answer: string): void {
      const current = requireGame();
      if (!Number.isInteger(index) || index < 0 || index > 2) return;
      const finalReflection = [...current.finalReflection];
      const fallbackQuestion = getPackById(current.packId).finalReflectionQuestions[index] ?? "";
      const existing = finalReflection[index] ?? { q: fallbackQuestion, a: "" };
      finalReflection[index] = { q: existing.q || fallbackQuestion, a: sanitizeInput(answer, 200) };
      game = { ...current, finalReflection, settings: { ...settings } };
      // 입력 중 포커스가 풀리지 않도록 여기서는 구독자에게 알리지 않고 저장만 한다.
      persistGame();
    },
    /** 결과 화면에서 '가장 영향을 받은 학생'을 고른다. 화면 깜빡임을 막기 위해 구독자 알림 없이 저장만 한다. */
    pickImpactStudent(studentId: string): void {
      const current = requireGame();
      if (!current.profiles.some((profile) => profile.id === studentId)) return;
      const cardId = current.lastDecision?.cardId ?? current.pendingCardId ?? "";
      const others = (current.impactPicks ?? []).filter((pick) => pick.week !== current.week);
      game = {
        ...current,
        impactPicks: [...others, { week: current.week, cardId, studentId }],
        settings: { ...settings },
      };
      persistGame();
    },
    updateSettings(patch: Partial<AppSettings>): void {
      settings = sanitizeSettings({ ...settings, ...patch });
      if (game) game = { ...game, settings: { ...settings } };
      saveSettings(settings, resolvedStorage);
      if (game) persistGame();
      applySettingsToDocument(settings);
      notify();
    },
    deleteRun(id: string): void {
      runs = deleteRunById(id, resolvedStorage);
      notify();
    },
    /** 교사용 편집기에서 검증한 사용자 팩을 저장한다. */
    saveCustomPack(raw: unknown): PackActionResult {
      const checked = validateCustomPack(raw);
      if (!checked.ok || !checked.pack) return { ok: false, errors: checked.errors };
      const others = getRegisteredCustomPacks().filter((pack) => pack.packId !== checked.pack!.packId);
      const next = [...others, checked.pack].slice(-12);
      registerCustomPacks(next);
      saveStoredCustomPacks(getRegisteredCustomPacks(), resolvedStorage);
      notify();
      return { ok: true, errors: [], pack: checked.pack };
    },
    deleteCustomPack(packId: string): PackActionResult {
      if (game && game.packId === packId) {
        return { ok: false, errors: ["진행 중이거나 결산 중인 학급이 이 팩을 사용하고 있어요. 학급을 정리한 뒤 삭제해 주세요."] };
      }
      const next = getRegisteredCustomPacks().filter((pack) => pack.packId !== packId);
      if (next.length === getRegisteredCustomPacks().length) {
        return { ok: false, errors: ["삭제할 사용자 팩을 찾지 못했어요."] };
      }
      registerCustomPacks(next);
      saveStoredCustomPacks(getRegisteredCustomPacks(), resolvedStorage);
      notify();
      return { ok: true, errors: [] };
    },
    exportBackup(): BackupFile {
      const now = new Date();
      const backup = buildBackup(game, runs, settings, getRegisteredCustomPacks(), now);
      saveLastBackupAt(now.toISOString(), resolvedStorage);
      return backup;
    },
    /** 설정 화면의 저장 공간·마지막 백업 표시에 쓴다. */
    getBackupInfo(): { lastBackupAt: string | null; usageBytes: number } {
      return {
        lastBackupAt: loadLastBackupAt(resolvedStorage),
        usageBytes: measureStorageUsage(resolvedStorage),
      };
    },
    importBackup(raw: unknown): BackupImportResult {
      const checked = validateBackup(raw);
      if (!checked.ok || !checked.backup) return { ok: false, errors: checked.errors };
      const backup = checked.backup;
      registerCustomPacks(backup.packs);
      saveStoredCustomPacks(getRegisteredCustomPacks(), resolvedStorage);
      settings = sanitizeSettings(backup.settings);
      runs = backup.runs.slice(0, 3);
      game = backup.state
        ? {
            ...backup.state,
            packId: getPackById(backup.state.packId).packId,
            settings: { ...settings },
          }
        : null;
      saveSettings(settings, resolvedStorage);
      saveRunList(runs, resolvedStorage);
      if (game) saveState(game, resolvedStorage);
      else clearState(resolvedStorage);
      applySettingsToDocument(settings);
      notify();
      return { ok: true, errors: [] };
    },
    clearAllData(): void {
      clearAllDataStorage(resolvedStorage);
      registerCustomPacks([]);
      game = null;
      runs = [];
      settings = { ...DEFAULT_SETTINGS };
      applySettingsToDocument(settings);
      notify();
    },
  };

  return store;
}

/** 브라우저 앱에서 쓰는 기본 저장소 인스턴스. */
export const store = createStore();
