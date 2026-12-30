// 앱 상태 저장소: 현재 게임·설정·지난 운영 기록을 들고 있고 localStorage에 자동 저장한다.

import { CONTENT_PACK } from "../data/content.ts";
import {
  getDecisionCardById,
  getEventCardById,
  createGame,
} from "../domain/content.ts";
import {
  advanceFromEventResult,
  applyDecision as applyDecisionEngine,
  applyEvent as applyEventEngine,
  beginEvents as beginEventsEngine,
  completeWeek as completeWeekEngine,
  redoWeek as redoWeekEngine,
} from "../domain/engine.ts";
import { buildRunSummary } from "../domain/reflection.ts";
import { DEFAULT_SETTINGS } from "../domain/settings.ts";
import type { AppSettings, DecisionResult, GameState, RunSummary } from "../domain/types.ts";
import {
  addRun,
  clearAllData as clearAllDataStorage,
  clearState,
  deleteRunById,
  getDefaultStorage,
  loadRuns,
  loadSettings,
  loadState,
  sanitizeInput,
  sanitizeSettings,
  saveSettings,
  saveState,
  type StorageLike,
} from "../storage/local.ts";

export type Store = ReturnType<typeof createStore>;

/** 설정을 문서 루트의 data 속성으로 반영한다. CSS가 테마·글자 크기·모션을 바꾼다. */
export function applySettingsToDocument(
  settings: AppSettings,
  doc: Document | null = typeof document !== "undefined" ? document : null,
): void {
  if (!doc) return;
  const root = doc.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.fontSize = settings.fontSize;
  root.dataset.reducedMotion = settings.reducedMotion ? "true" : "false";
}

export function createStore(storage: StorageLike | null | undefined = undefined) {
  const resolvedStorage: StorageLike | null = storage === undefined ? getDefaultStorage() : storage;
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
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    startNewGame(seed: number, className: string): GameState {
      const next = createGame(seed, className, settings);
      game = next;
      persistGame();
      notify();
      return game;
    },
    startFromRun(run: Pick<RunSummary, "seed" | "className">): GameState {
      return store.startNewGame(run.seed, run.className);
    },
    applyDecision(cardId: string, optionId: string, predicted = ""): DecisionResult {
      const current = requireGame();
      const card = getDecisionCardById(cardId);
      if (!card) throw new Error(`의사결정 카드 '${cardId}'를 찾을 수 없습니다.`);
      const prepared: GameState = { ...current, predicted: sanitizeInput(predicted, 60) };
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
      const event = getEventCardById(eventId);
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
      const fallbackQuestion = CONTENT_PACK.finalReflectionQuestions[index] ?? "";
      const existing = finalReflection[index] ?? { q: fallbackQuestion, a: "" };
      finalReflection[index] = { q: existing.q || fallbackQuestion, a: sanitizeInput(answer, 200) };
      game = { ...current, finalReflection, settings: { ...settings } };
      // 입력 중 포커스가 풀리지 않도록 여기서는 구독자에게 알리지 않고 저장만 한다.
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
    clearAllData(): void {
      clearAllDataStorage(resolvedStorage);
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
