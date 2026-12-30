import { beforeEach, describe, expect, it } from "vitest";
import { createStore } from "../../src/app/store.ts";
import { CONTENT_PACK, PACKS } from "../../src/data/content.ts";
import { TEACHER_NOTES, getTeacherNote } from "../../src/data/teacher-notes.ts";
import { createGame, getDecisionCardForWeek, getWeekDecisionTags, resolveEvent, getEventCardById } from "../../src/domain/content.ts";
import { advanceFromEventResult, applyDecision, applyEvent, beginEvents, completeWeek, redoWeek } from "../../src/domain/engine.ts";
import { registerCustomPacks } from "../../src/domain/packs.ts";
import { buildEnding, buildRunSummary } from "../../src/domain/reflection.ts";
import { DEFAULT_SETTINGS, STORAGE_KEYS } from "../../src/domain/settings.ts";
import { FORBIDDEN_WORDS } from "../../src/domain/validate.ts";
import type { ContentPack, GameState, PredictionMap } from "../../src/domain/types.ts";
import {
  buildBackup,
  loadState,
  loadStoredCustomPacks,
  migrateGameState,
  saveStoredCustomPacks,
  validateBackup,
  type StorageLike,
} from "../../src/storage/local.ts";

class MemoryStorage implements StorageLike {
  map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function legacyState(): Record<string, unknown> {
  const state = structuredClone(createGame(4821, "옛 반")) as unknown as Record<string, unknown>;
  delete state.packId;
  delete state.predictedDirections;
  delete state.weekBranches;
  return state;
}

function customPackFrom(packId: string, newId: string): ContentPack {
  const pack = structuredClone(PACKS.find((item) => item.packId === packId)!);
  pack.packId = newId;
  pack.kind = "mini";
  pack.title = `${pack.title.slice(0, 18)} (사본)`;
  return pack;
}

function quickFinish(state: GameState): GameState {
  let current = state;
  for (let week = 1; week <= 4; week += 1) {
    const card = getDecisionCardForWeek(current.week, 0, current.packId);
    current = applyDecision(current, card, card.options[week % card.options.length].id).state;
    current = completeWeek({ ...current, phase: "weekSummary" }, { tags: ["공정을 우선함"], memo: "" });
  }
  return current;
}

beforeEach(() => {
  registerCustomPacks([]);
});

describe("저장 스키마 마이그레이션", () => {
  it("기존 v1 상태에 없던 팩 ID·예측·분기 기록을 기본값으로 채운다", () => {
    const migrated = migrateGameState(legacyState());
    expect(migrated).not.toBeNull();
    expect(migrated!.packId).toBe("core");
    expect(migrated!.predictedDirections).toEqual({});
    expect(migrated!.weekBranches).toEqual([]);
    expect(migrated!.seed).toBe(4821);
    expect(migrated!.className).toBe("옛 반");
  });

  it("알 수 없는 팩 ID는 기본 팩으로, 유효한 팩 ID는 그대로 둔다", () => {
    const unknown = legacyState();
    unknown.packId = "nope";
    expect(migrateGameState(unknown)!.packId).toBe("core");
    const exam = createGame(1, "시험 반", undefined, "pack-exam");
    expect(migrateGameState(exam)!.packId).toBe("pack-exam");
  });

  it("주 시작 스냅샷도 함께 마이그레이션하고 손상된 상태는 거부한다", () => {
    const state = createGame(4821, "우리 반");
    const card = getDecisionCardForWeek(1, 0);
    const applied = applyDecision(state, card, card.options[0].id).state;
    const raw = structuredClone(applied) as unknown as Record<string, unknown>;
    delete raw.packId;
    delete raw.predictedDirections;
    delete raw.weekBranches;
    const snapshot = raw.weekStartSnapshot as Record<string, unknown>;
    delete snapshot.packId;
    delete snapshot.predictedDirections;
    delete snapshot.weekBranches;
    const migrated = migrateGameState(raw)!;
    expect(migrated.weekStartSnapshot!.packId).toBe("core");
    expect(migrated.weekStartSnapshot!.weekBranches).toEqual([]);
    expect(migrated.weekBranches).toEqual([]);

    expect(migrateGameState({ ...legacyState(), version: 2 })).toBeNull();
    expect(migrateGameState({ ...legacyState(), students: [] })).toBeNull();
    expect(migrateGameState({ ...legacyState(), week: 9 })).toBeNull();
    expect(migrateGameState({ ...legacyState(), weekStartSnapshot: "bad" })).toBeNull();
    expect(migrateGameState(null)).toBeNull();
  });

  it("저장소의 옛 상태 JSON을 읽어 새 필드가 채워진 상태로 연다", () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEYS.state, JSON.stringify({ ...legacyState(), predicted: "예상" }));
    const loaded = loadState(storage);
    expect(loaded?.packId).toBe("core");
    expect(loaded?.predicted).toBe("예상");
    expect(loaded?.predictedDirections).toEqual({});
    expect(loaded?.weekBranches).toEqual([]);
  });
});

describe("지표 예측과 분기 기록", () => {
  it("결정 시 예측 방향을 유지하고 스냅샷·다음 주에는 남기지 않는다", () => {
    const base = createGame(4821, "예측 반");
    const card = getDecisionCardForWeek(1, 0);
    const predictions: PredictionMap = { fairness: "up", safety: "down" };
    const prepared: GameState = { ...base, predictedDirections: predictions, predicted: "공정은 오를 것 같아요" };
    const applied = applyDecision(prepared, card, card.options[0].id).state;
    expect(applied.predictedDirections).toEqual(predictions);
    expect(applied.predicted).toBe("공정은 오를 것 같아요");
    expect(applied.weekStartSnapshot!.predictedDirections).toEqual({});
    expect(applied.weekStartSnapshot!.predicted).toBe("");

    const nextWeek = completeWeek({ ...applied, phase: "weekSummary" }, { tags: [], memo: "" });
    expect(nextWeek.predictedDirections).toEqual({});
    expect(nextWeek.weekBranches).toEqual([]);
    expect(nextWeek.predicted).toBe("");
  });

  it("다시 하기 전 결정을 분기 기록으로 남기고 예측을 초기화한다", () => {
    const base = createGame(4821, "분기 반");
    const card = getDecisionCardForWeek(1, 0);
    const prepared: GameState = { ...base, predictedDirections: { fairness: "up" } };
    const first = applyDecision(prepared, card, "friends");
    const restored = redoWeek(first.state);
    expect(restored.week).toBe(1);
    expect(restored.phase).toBe("decision");
    expect(restored.predicted).toBe("");
    expect(restored.predictedDirections).toEqual({});
    expect(restored.weekBranches).toHaveLength(1);
    const branch = restored.weekBranches[0];
    expect(branch.id).toBe("1-1");
    expect(branch.week).toBe(1);
    expect(branch.stage).toBe("decision");
    expect(branch.stageLabel).toBe("결정 직후");
    expect(branch.decision?.optionId).toBe("friends");
    expect(branch.decision?.optionLabel).toBe(card.options[1].label);
    expect(branch.decision?.deltas).toEqual(first.result.deltas);
    expect(branch.decision?.predictedDirections).toEqual({ fairness: "up" });
    expect(branch.decision?.reactions.length).toBe(first.result.reactions.length);
    expect(branch.endMetrics).toEqual(first.state.classMetrics);
    expect(branch.deltas).toEqual(first.result.deltas);

    // 두 번째 도전을 다른 선택으로 하고 다시 하면 분기가 하나 더 쌓인다.
    const second = applyDecision(restored, card, "quiet-first");
    expect(second.state.weekBranches).toHaveLength(1);
    const restoredAgain = redoWeek(second.state);
    expect(restoredAgain.weekBranches.map((item) => item.id)).toEqual(["1-1", "1-2"]);
    expect(restoredAgain.weekBranches[0].decision?.optionId).toBe("friends");
    expect(restoredAgain.weekBranches[1].decision?.optionId).toBe("quiet-first");
  });

  it("주간 반성에서 다시 하면 사건 선택과 주간 지표까지 분기 기록에 남는다", () => {
    const base = createGame(4821, "주간 분기 반");
    const card = getDecisionCardForWeek(1, 0);
    let state = applyDecision({ ...base, predictedDirections: { fairness: "up" } }, card, "random").state;
    state = beginEvents(state);
    for (let i = 0; i < 2; i += 1) {
      const event = getEventCardById(state.currentEventId!)!;
      const resolved = resolveEvent(event, getWeekDecisionTags(state));
      const applied = applyEvent(state, event, event.kind === "choice" ? resolved.options[0].id : undefined);
      state = advanceFromEventResult(applied.state);
    }
    expect(state.phase).toBe("weekSummary");
    const restored = redoWeek(state);
    expect(restored.phase).toBe("decision");
    expect(restored.weekBranches).toHaveLength(1);
    const branch = restored.weekBranches[0];
    expect(branch.stage).toBe("week");
    expect(branch.stageLabel).toBe("주간 반성");
    expect(branch.eventChoices).toHaveLength(2);
    expect(branch.endMetrics).toEqual(state.classMetrics);
    expect(branch.deltas).toEqual(state.classMetrics && {
      participation: state.classMetrics.participation - state.weekStartSnapshot!.classMetrics.participation,
      safety: state.classMetrics.safety - state.weekStartSnapshot!.classMetrics.safety,
      fairness: state.classMetrics.fairness - state.weekStartSnapshot!.classMetrics.fairness,
      responsibility: state.classMetrics.responsibility - state.weekStartSnapshot!.classMetrics.responsibility,
    });
  });

  it("스토어가 예측 방향을 정리해 저장하고 잘못된 값은 버린다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    store.startNewGame(4821, "스토어 예측");
    const card = getDecisionCardForWeek(1, 0);
    store.applyDecision(card.id, card.options[0].id, "예상 메모", { fairness: "up", safety: "nonsense", bogus: "up" } as never);
    expect(store.getGame()!.predictedDirections).toEqual({ fairness: "up" });
    expect(loadState(storage)!.predictedDirections).toEqual({ fairness: "up" });
    store.redoWeek();
    expect(store.getGame()!.predictedDirections).toEqual({});
    expect(store.getGame()!.weekBranches).toHaveLength(1);
    expect(store.getGame()!.weekBranches[0].decision?.predictedDirections).toEqual({ fairness: "up" });
  });
});

describe("사용자 팩·백업", () => {
  it("검증된 사용자 팩을 저장하고 새 스토어에서도 불러온다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    const custom = customPackFrom("pack-exam", "custom-my-exam");
    const saved = store.saveCustomPack(custom);
    expect(saved.ok).toBe(true);
    expect(store.getCustomPacks().map((pack) => pack.packId)).toEqual(["custom-my-exam"]);
    expect(loadStoredCustomPacks(storage)).toHaveLength(1);

    const game = store.startNewGame(11, "사용자 반", "custom-my-exam");
    expect(game.packId).toBe("custom-my-exam");
    expect(game.pendingCardId!.startsWith("ex-")).toBe(true);
    expect(store.deleteCustomPack("custom-my-exam").ok).toBe(false);
    store.restartFromScratch();
    expect(store.deleteCustomPack("custom-my-exam").ok).toBe(true);
    expect(store.getCustomPacks()).toEqual([]);

    store.saveCustomPack(custom);
    const restored = createStore(storage);
    expect(restored.getCustomPacks().map((pack) => pack.packId)).toEqual(["custom-my-exam"]);
    const restarted = restored.startNewGame(12, "다시", "custom-my-exam");
    expect(restarted.pendingCardId!.startsWith("ex-")).toBe(true);
    expect(restored.deleteCustomPack("missing")).toMatchObject({ ok: false });
  });

  it("잘못된 사용자 팩은 저장하지 않는다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    const bad = customPackFrom("pack-exam", "not-custom");
    const result = store.saveCustomPack(bad);
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(store.getCustomPacks()).toEqual([]);
    expect(saveStoredCustomPacks([bad as unknown as ContentPack], storage)).toBe(true);
    expect(loadStoredCustomPacks(storage)).toEqual([]);
  });

  it("백업을 내보내고 다른 스토어로 가져오면 상태·설정·사용자 팩이 복원된다", () => {
    const storageA = new MemoryStorage();
    const storeA = createStore(storageA);
    const custom = customPackFrom("pack-online", "custom-backup-online");
    expect(storeA.saveCustomPack(custom).ok).toBe(true);
    storeA.updateSettings({ contrast: "high", theme: "dark", fontSize: "lg", reducedMotion: true, readableSpacing: true });
    storeA.startNewGame(2026, "백업 반");
    const card = getDecisionCardForWeek(1, 0);
    storeA.applyDecision(card.id, "friends", "친구와 앉으면 즐거울 것 같아요", { participation: "up", safety: "down" });

    const backup = storeA.exportBackup();
    expect(backup.app).toBe("classroom-sim");
    expect(backup.state?.phase).toBe("decisionResult");
    expect(backup.state?.predictedDirections).toEqual({ participation: "up", safety: "down" });
    expect(backup.packs.map((pack) => pack.packId)).toEqual(["custom-backup-online"]);
    expect(backup.settings.contrast).toBe("high");

    const storageB = new MemoryStorage();
    const storeB = createStore(storageB);
    const imported = storeB.importBackup(JSON.parse(JSON.stringify(backup)));
    expect(imported).toEqual({ ok: true, errors: [] });
    expect(storeB.getGame()?.className).toBe("백업 반");
    expect(storeB.getGame()?.phase).toBe("decisionResult");
    expect(storeB.getGame()?.predictedDirections).toEqual({ participation: "up", safety: "down" });
    expect(storeB.getSettings()).toEqual({ fontSize: "lg", theme: "dark", reducedMotion: true, contrast: "high", readableSpacing: true });
    expect(storeB.getCustomPacks().map((pack) => pack.packId)).toEqual(["custom-backup-online"]);
    expect(loadStoredCustomPacks(storageB)).toHaveLength(1);

    // 가져온 사용자 팩으로 새 학급도 시작할 수 있다.
    const next = createStore(storageB).startNewGame(5, "이어서", "custom-backup-online");
    expect(next.pendingCardId!.startsWith("on-")).toBe(true);
  });

  it("백업에는 지난 운영의 학생 한마디가 포함되고 가져오기에서 정규화된다", () => {
    const finished = quickFinish(createGame(4821, "기록 반"));
    const run = buildRunSummary(finished, new Date("2026-12-30T00:00:00.000Z"));
    expect(run.studentReflections).toHaveLength(8);
    expect(run.packId).toBe("core");
    const backup = buildBackup(finished, [run], { ...DEFAULT_SETTINGS, contrast: "high" }, [], new Date("2026-12-30T00:00:00.000Z"));
    const json = JSON.parse(JSON.stringify(backup)) as Record<string, unknown>;
    const checked = validateBackup(json);
    expect(checked.ok).toBe(true);
    expect(checked.backup!.runs[0].studentReflections).toHaveLength(8);
    expect(checked.backup!.state?.finalReflection).toHaveLength(3);
  });

  it("손상되었거나 이 앱의 백업이 아닌 파일은 거부하고 기존 데이터를 바꾸지 않는다", () => {
    const base = buildBackup(null, [], DEFAULT_SETTINGS, []);
    expect(validateBackup({ ...base, app: "other" }).ok).toBe(false);
    expect(validateBackup({ ...base, app: "other" }).errors.join("\n")).toContain("백업 파일이 아닙니다");
    expect(validateBackup({ ...base, version: 2 }).ok).toBe(false);
    expect(validateBackup({ ...base, state: { version: 1, seed: 1 } }).ok).toBe(false);
    expect(validateBackup({ ...base, packs: [{ packId: "bad" }] }).ok).toBe(false);
    expect(validateBackup({ ...base, runs: [{ id: 1 }] }).ok).toBe(false);
    expect(validateBackup("not an object").ok).toBe(false);
    expect(validateBackup({ ...base, state: { ...legacyState(), packId: "custom-missing" } }).backup?.state?.packId).toBe("core");

    const storage = new MemoryStorage();
    const store = createStore(storage);
    store.startNewGame(1, "지켜질 반");
    const failed = store.importBackup({ ...base, app: "other" });
    expect(failed.ok).toBe(false);
    expect(store.getGame()?.className).toBe("지켜질 반");
  });
});

describe("콘텐츠 다양화와 교사용 해설", () => {
  it("학생 소회가 같은 문장에 과도하게 겹치지 않는다", () => {
    const endings = [0, 17, 99, 4821].map((seed) => buildEnding(quickFinish(createGame(seed, "소회 반"))));
    for (const ending of endings) {
      const texts = ending.studentReflections.map((item) => item.text);
      expect(texts).toHaveLength(8);
      const counts = new Map<string, number>();
      for (const text of texts) {
        expect(text.length).toBeLessThanOrEqual(70);
        counts.set(text, (counts.get(text) ?? 0) + 1);
      }
      expect(Math.max(...counts.values())).toBeLessThanOrEqual(2);
    }
  });

  it("기본 팩 의사결정 카드 16장 모두 교사용 해설이 있다", () => {
    const ids = CONTENT_PACK.decisionCards.map((card) => card.id);
    expect(ids).toHaveLength(16);
    for (const id of ids) {
      const note = getTeacherNote(id);
      expect(note, id).toBeTruthy();
      expect(note!.concept.length).toBeGreaterThan(1);
      expect(note!.summary.length).toBeGreaterThan(10);
      expect(note!.facilitation.length).toBeGreaterThanOrEqual(2);
      expect(note!.watchFor.length).toBeGreaterThan(10);
    }
    expect(Object.keys(TEACHER_NOTES)).toHaveLength(16);
    for (const note of Object.values(TEACHER_NOTES)) {
      const text = [note.concept, note.summary, ...note.facilitation, note.watchFor].join(" ");
      for (const word of FORBIDDEN_WORDS) expect(text).not.toContain(word);
    }
    expect(getTeacherNote("no-such-card")).toBeUndefined();
  });
});
