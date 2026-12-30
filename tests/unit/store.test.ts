import { describe, expect, it } from "vitest";
import { createStore } from "../../src/app/store.ts";
import {
  getDecisionCardForWeek,
  getEventCardById,
  getWeekDecisionTags,
  resolveEvent,
} from "../../src/domain/content.ts";
import { DEFAULT_SETTINGS, STORAGE_KEYS } from "../../src/domain/settings.ts";
import { loadRuns, loadSettings, loadState, type StorageLike } from "../../src/storage/local.ts";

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

function playWeek(store: ReturnType<typeof createStore>, optionIndex = 0, memo = "함께 의논했어요."): void {
  const game = store.getGame()!;
  const card = getDecisionCardForWeek(game.week, 0);
  const option = card.options[optionIndex % card.options.length];
  store.applyDecision(card.id, option.id, "예상 한 줄");
  store.beginEvents();
  while (store.getGame()!.phase === "event") {
    const current = store.getGame()!;
    const event = getEventCardById(current.currentEventId!)!;
    if (event.kind === "auto") {
      store.applyEvent(event.id);
    } else {
      const resolved = resolveEvent(event, getWeekDecisionTags(current));
      store.applyEvent(event.id, resolved.options[optionIndex % resolved.options.length].id);
    }
    store.advanceEvent();
  }
  store.completeWeek({ tags: ["공정을 우선함"], memo });
}

describe("스토어", () => {
  it("새 학급을 시작하고 진행 상태를 자동 저장한다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    expect(store.getGame()).toBeNull();
    expect(store.getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(store.getRuns()).toEqual([]);

    const game = store.startNewGame(4821, "  별이 빛나는 우리 반 일곱 번째  ");
    expect(game.seed).toBe(4821);
    expect(game.className.length).toBeLessThanOrEqual(12);
    expect(game.phase).toBe("decision");
    expect(loadState(storage)).toEqual(game);
    expect(() => store.startNewGame(-5, "우리 반")).toThrow();
    expect(store.getGame()!.seed).toBe(4821);
  });

  it("결정·사건·주간 반성을 진행하며 단계에 맞는 결과를 돌려준다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    store.startNewGame(4821, "우리 반");
    const card = getDecisionCardForWeek(1, 0);
    const result = store.applyDecision(card.id, card.options[0].id, "  공정이\u0000오를 것 같아요  ");
    expect(result.before).toBeTruthy();
    expect(store.getGame()!.predicted).toBe("공정이 오를 것 같아요");
    expect(store.getGame()!.phase).toBe("decisionResult");
    expect(loadState(storage)!.phase).toBe("decisionResult");

    store.beginEvents();
    expect(store.getGame()!.phase).toBe("event");
    const firstEvent = getEventCardById(store.getGame()!.currentEventId!)!;
    store.applyEvent(firstEvent.id);
    expect(store.getGame()!.phase).toBe("eventResult");
    store.advanceEvent();
    if (store.getGame()!.phase === "event") {
      const secondEvent = getEventCardById(store.getGame()!.currentEventId!)!;
      store.applyEvent(secondEvent.id);
      store.advanceEvent();
    }
    expect(store.getGame()!.phase).toBe("weekSummary");
    store.completeWeek({ tags: ["공정을 우선함"], memo: "  첫 주 메모  " });
    expect(store.getGame()!.week).toBe(2);
    expect(store.getGame()!.phase).toBe("decision");
    expect(store.getGame()!.reflections[0].memo).toBe("첫 주 메모");
    expect(loadState(storage)!.week).toBe(2);
    expect(store.getRuns()).toEqual([]);
  });

  it("이번 주 다시 하기는 2주차 시작 상태로 되돌리고 완료 기록을 유지한다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    store.startNewGame(4821, "우리 반");
    playWeek(store, 0);
    const week2Start = structuredClone(store.getGame()!);

    const card = getDecisionCardForWeek(2, 0);
    const friends = store.applyDecision(card.id, "friends", "");
    expect(store.getGame()!.weekStartSnapshot).not.toBeNull();
    store.redoWeek();
    expect(store.getGame()!.week).toBe(2);
    expect(store.getGame()!.phase).toBe("decision");
    expect(store.getGame()!.history).toHaveLength(1);
    expect(store.getGame()!.choiceLog).toEqual(week2Start.choiceLog);
    expect(store.getGame()!.students).toEqual(week2Start.students);
    expect(loadState(storage)!.phase).toBe("decision");

    const mixed = store.applyDecision(card.id, "mixed", "");
    expect(mixed.deltas).not.toEqual(friends.deltas);
    expect(() => store.redoWeek()).not.toThrow();
  });

  it("4주를 마치면 운영 기록을 한 번만 저장하고, 최종 성찰을 저장한다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    store.startNewGame(4821, "우리 반");
    for (let week = 1; week <= 4; week += 1) playWeek(store, week % 3, `${week}주차 메모`);
    expect(store.getGame()!.phase).toBe("finished");
    expect(store.getRuns()).toHaveLength(1);
    expect(loadRuns(storage)).toHaveLength(1);
    const firstRun = store.getRuns()[0];
    expect(firstRun.seed).toBe(4821);
    expect(firstRun.className).toBe("우리 반");
    expect(firstRun.choices).toHaveLength(12);
    expect(firstRun.metrics).toEqual(store.getGame()!.classMetrics);
    expect(() => store.completeWeek({ tags: [], memo: "" })).toThrow();

    store.updateFinalReflection(0, "  가장 기억에 남는 결정은 자리 배치였어요.\u0000  ");
    expect(store.getGame()!.finalReflection[0].a).toBe("가장 기억에 남는 결정은 자리 배치였어요.");
    expect(loadState(storage)!.finalReflection[0].a).toBe("가장 기억에 남는 결정은 자리 배치였어요.");
    store.updateFinalReflection(2, "가".repeat(250));
    expect(store.getGame()!.finalReflection[2].a.length).toBe(200);
    expect(store.getRuns()).toHaveLength(1);
  });

  it("같은 시드로 다시 운영하면 새 기록으로 저장하고 3개까지만 남긴다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    store.startNewGame(4821, "우리 반");
    for (let run = 0; run < 4; run += 1) {
      if (run > 0) {
        const previous = store.getRuns()[0];
        const restarted = store.startFromRun(previous);
        expect(restarted.seed).toBe(4821);
        expect(restarted.className).toBe("우리 반");
        expect(restarted.week).toBe(1);
      }
      for (let week = 1; week <= 4; week += 1) playWeek(store, (run + week) % 3, `run ${run} week ${week}`);
    }
    const runs = store.getRuns();
    expect(runs).toHaveLength(3);
    expect(new Set(runs.map((r) => r.id)).size).toBe(3);
    expect(loadRuns(storage)).toHaveLength(3);
    expect(runs[0].choices).not.toEqual(runs[1].choices);
  });

  it("설정을 바꾸면 저장되고 새 스토어에서도 유지된다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    store.startNewGame(77, "초록 반");
    store.updateSettings({ theme: "dark", fontSize: "lg", reducedMotion: true, contrast: "high" });
    expect(store.getSettings()).toEqual({ fontSize: "lg", theme: "dark", reducedMotion: true, contrast: "high" });
    expect(loadSettings(storage)).toEqual({ fontSize: "lg", theme: "dark", reducedMotion: true, contrast: "high" });
    expect(store.getGame()!.settings).toEqual({ fontSize: "lg", theme: "dark", reducedMotion: true, contrast: "high" });

    const restored = createStore(storage);
    expect(restored.getSettings()).toEqual({ fontSize: "lg", theme: "dark", reducedMotion: true, contrast: "high" });
    expect(restored.getGame()!.seed).toBe(77);
    expect(restored.getGame()!.className).toBe("초록 반");
  });

  it("기록을 삭제하고, 현재 학급만 처음부터 시작하고, 전체 데이터를 지운다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    store.updateSettings({ fontSize: "lg" });
    store.startNewGame(4821, "우리 반");
    for (let week = 1; week <= 4; week += 1) playWeek(store, 0);
    const runId = store.getRuns()[0].id;
    expect(store.getRuns()).toHaveLength(1);
    store.deleteRun(runId);
    expect(store.getRuns()).toEqual([]);
    expect(loadRuns(storage)).toEqual([]);
    expect(store.getSettings().fontSize).toBe("lg");

    store.startNewGame(4821, "우리 반");
    store.restartFromScratch();
    expect(store.getGame()).toBeNull();
    expect(loadState(storage)).toBeNull();
    expect(store.getSettings().fontSize).toBe("lg");

    store.startNewGame(1, "다시");
    store.clearAllData();
    expect(store.getGame()).toBeNull();
    expect(store.getRuns()).toEqual([]);
    expect(store.getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(storage.map.size).toBe(0);

    // 손상된 저장소에서 시작해도 기본값으로 뜬다.
    storage.setItem(STORAGE_KEYS.state, "{broken");
    storage.setItem(STORAGE_KEYS.runs, "not json");
    storage.setItem(STORAGE_KEYS.settings, "oops");
    const fresh = createStore(storage);
    expect(fresh.getGame()).toBeNull();
    expect(fresh.getRuns()).toEqual([]);
    expect(fresh.getSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
