import { beforeEach, describe, expect, it } from "vitest";
import { createGame } from "../../src/domain/content.ts";
import { DEFAULT_SETTINGS, MAX_RUNS, STORAGE_KEYS } from "../../src/domain/settings.ts";
import { buildRunSummary } from "../../src/domain/reflection.ts";
import {
  addRun,
  clearAllData,
  clearState,
  deleteRunById,
  loadRuns,
  loadSettings,
  loadState,
  sanitizeInput,
  saveRunList,
  saveSettings,
  saveState,
  type StorageLike,
} from "../../src/storage/local.ts";
import type { GameState, RunSummary } from "../../src/domain/types.ts";

class MemoryStorage implements StorageLike {
  map = new Map<string, string>();
  throwOnSet = false;
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    if (this.throwOnSet) throw new Error("QuotaExceeded");
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function runSummary(id: string, seed: number, ts: number): RunSummary {
  const finished = { ...createGame(seed, `반 ${id}`), phase: "finished" as const };
  const summary = buildRunSummary(finished, new Date(ts));
  return { ...summary, id };
}

function finishedState(seed = 4821): GameState {
  const game = createGame(seed, "우리 반");
  return { ...game, phase: "finished" };
}

describe("입력 정리", () => {
  it("제어문자를 지우고 공백을 정리하며 길이를 제한한다", () => {
    expect(sanitizeInput("  안녕\u0000하세요\n반가워요  ", 10)).toBe("안녕 하세요 반가워");
    expect(sanitizeInput("a\u0007b\u001fc", 10)).toBe("a b c");
    expect(sanitizeInput("가나다라마바사", 3)).toBe("가나다");
    expect(sanitizeInput("<script>alert(1)</script>", 12)).toBe("<script>aler");
    expect(sanitizeInput("<b>별칭</b>", 20)).toBe("<b>별칭</b>");
    expect(sanitizeInput("   ", 10)).toBe("");
    expect(sanitizeInput(12345, 10)).toBe("");
    expect(sanitizeInput(null, 10)).toBe("");
  });
});

describe("설정 저장", () => {
  let storage: MemoryStorage;
  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it("없거나 손상된 설정은 기본값으로 돌아간다", () => {
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
    storage.setItem(STORAGE_KEYS.settings, "{bad json");
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
    storage.setItem(STORAGE_KEYS.settings, JSON.stringify({ fontSize: "huge", theme: "neon", reducedMotion: "yes" }));
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });

  it("유효한 설정을 저장하고 복원한다", () => {
    const settings = { fontSize: "lg" as const, theme: "dark" as const, reducedMotion: true, contrast: "high" as const, readableSpacing: true };
    expect(saveSettings(settings, storage)).toBe(true);
    expect(loadSettings(storage)).toEqual(settings);
    expect(JSON.parse(storage.getItem(STORAGE_KEYS.settings)!)).toEqual(settings);
  });

  it("저장소가 없거나 쓰기에 실패해도 예외를 던지지 않는다", () => {
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(saveSettings({ ...DEFAULT_SETTINGS, theme: "dark" }, null)).toBe(false);
    storage.throwOnSet = true;
    expect(saveSettings({ ...DEFAULT_SETTINGS, theme: "dark" }, storage)).toBe(false);
  });
});

describe("진행 상태 저장", () => {
  it("상태를 자동 저장하고 그대로 복원한다", () => {
    const storage = new MemoryStorage();
    const game = createGame(4821, "우리 반");
    expect(saveState(game, storage)).toBe(true);
    expect(loadState(storage)).toEqual(game);
  });

  it("손상된 JSON이나 잘못된 상태는 null로 처리한다", () => {
    const storage = new MemoryStorage();
    expect(loadState(storage)).toBeNull();
    storage.setItem(STORAGE_KEYS.state, "{broken");
    expect(loadState(storage)).toBeNull();
    storage.setItem(STORAGE_KEYS.state, JSON.stringify({ version: 2, seed: 1 }));
    expect(loadState(storage)).toBeNull();
    storage.setItem(STORAGE_KEYS.state, JSON.stringify({ ...createGame(1, "우리 반"), students: [] }));
    expect(loadState(storage)).toBeNull();
  });

  it("상태를 지우고 저장 실패를 조용히 처리한다", () => {
    const storage = new MemoryStorage();
    saveState(createGame(1, "우리 반"), storage);
    clearState(storage);
    expect(loadState(storage)).toBeNull();
    storage.throwOnSet = true;
    expect(saveState(createGame(1, "우리 반"), storage)).toBe(false);
  });

  it("저장소가 없어도 예외 없이 동작한다", () => {
    expect(loadState(null)).toBeNull();
    expect(saveState(createGame(1, "우리 반"), null)).toBe(false);
  });
});

describe("지난 운영 기록", () => {
  it("최신 기록을 앞에 두고 최대 3개만 보관한다", () => {
    const storage = new MemoryStorage();
    const runs = [1, 2, 3, 4].map((n) => runSummary(`r${n}`, 1000 + n, 1_800_000_000_000 + n));
    let current: RunSummary[] = [];
    for (const run of runs) current = addRun(run, storage);
    expect(current).toHaveLength(MAX_RUNS);
    expect(current.map((r) => r.id)).toEqual(["r4", "r3", "r2"]);
    expect(loadRuns(storage).map((r) => r.id)).toEqual(["r4", "r3", "r2"]);
  });

  it("손상된 기록 JSON과 잘못된 항목은 걸러 낸다", () => {
    const storage = new MemoryStorage();
    expect(loadRuns(storage)).toEqual([]);
    storage.setItem(STORAGE_KEYS.runs, "{oops");
    expect(loadRuns(storage)).toEqual([]);
    storage.setItem(
      STORAGE_KEYS.runs,
      JSON.stringify([{ id: "broken" }, runSummary("ok", 1, 1_800_000_000_000), null]),
    );
    const loaded = loadRuns(storage);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe("ok");
    expect(loaded[0].choices).toEqual([]);
    expect(loaded[0].history).toEqual([]);
  });

  it("기록을 id로 삭제하고 목록을 저장한다", () => {
    const storage = new MemoryStorage();
    addRun(runSummary("a", 1, 1_800_000_000_001), storage);
    addRun(runSummary("b", 2, 1_800_000_000_002), storage);
    addRun(runSummary("c", 3, 1_800_000_000_003), storage);
    const afterDelete = deleteRunById("b", storage);
    expect(afterDelete.map((r) => r.id)).toEqual(["c", "a"]);
    expect(deleteRunById("missing", storage).map((r) => r.id)).toEqual(["c", "a"]);
    saveRunList([], storage);
    expect(loadRuns(storage)).toEqual([]);
  });

  it("전체 데이터를 삭제하면 세 키가 모두 사라진다", () => {
    const storage = new MemoryStorage();
    saveState(createGame(1, "우리 반"), storage);
    saveSettings({ ...DEFAULT_SETTINGS, fontSize: "lg" }, storage);
    addRun(runSummary("a", 1, 1_800_000_000_001), storage);
    expect(storage.map.size).toBe(3);
    clearAllData(storage);
    expect(storage.map.size).toBe(0);
    expect(loadState(storage)).toBeNull();
    expect(loadRuns(storage)).toEqual([]);
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });

  it("완료 상태가 아닌 요약은 저장하지 않는다", () => {
    const storage = new MemoryStorage();
    const fake = { ...buildRunSummary(finishedState()), metrics: null } as unknown as RunSummary;
    expect(addRun(fake, storage)).toEqual([]);
  });
});
