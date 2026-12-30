import { beforeEach, describe, expect, it } from "vitest";
import { createStore } from "../../src/app/store.ts";
import { PACKS } from "../../src/data/content.ts";
import {
  createGame,
  getDecisionCardForWeek,
  getEventCardById,
  getWeekDecisionTags,
  resolveEvent,
} from "../../src/domain/content.ts";
import { advanceFromEventResult, applyDecision, applyEvent, beginEvents, completeWeek } from "../../src/domain/engine.ts";
import {
  addCardForWeek,
  applyRuleTarget,
  balanceMessagesForCard,
  clonePackAsCustom,
  removeCardFromWeek,
  ruleConditionKind,
  ruleTargetOf,
  setRuleCondition,
} from "../../src/domain/pack-form.ts";
import { registerCustomPacks, validateCustomPack } from "../../src/domain/packs.ts";
import { buildEnding, buildWeeklySummary } from "../../src/domain/reflection.ts";
import { DEFAULT_SETTINGS, STORAGE_KEYS } from "../../src/domain/settings.ts";
import { formatByteSize, getBackupReminder } from "../../src/domain/storage-status.ts";
import type { ContentPack, EffectRule, GameState, Week } from "../../src/domain/types.ts";
import {
  clearAllData,
  loadLastBackupAt,
  loadLessonNotes,
  loadSettings,
  loadState,
  measureStorageUsage,
  migrateGameState,
  sanitizeSettings,
  saveLastBackupAt,
  saveLessonNotes,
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

function builtIn(packId: string): ContentPack {
  return structuredClone(PACKS.find((pack) => pack.packId === packId)!);
}

function finishEvents(state: GameState, optionIndex = 0): GameState {
  let current = state;
  while (current.phase === "event") {
    const event = getEventCardById(current.currentEventId!, current.packId)!;
    const resolved = resolveEvent(event, getWeekDecisionTags(current));
    const applied =
      event.kind === "auto"
        ? applyEvent(current, event)
        : applyEvent(current, event, resolved.options[optionIndex % resolved.options.length].id);
    current = advanceFromEventResult(applied.state);
  }
  return current;
}

function playWeek(state: GameState, optionIndex = 0): GameState {
  const card = getDecisionCardForWeek(state.week, 0, state.packId);
  let current = applyDecision(state, card, card.options[optionIndex % card.options.length].id).state;
  current = beginEvents(current);
  current = finishEvents(current, optionIndex);
  return completeWeek(current, { tags: ["공정을 우선함"], memo: `${state.week}주차 메모` });
}

function finishGame(seed = 4821, packId = "core"): GameState {
  let state = createGame(seed, "햇살 반", undefined, packId);
  for (let week = 1; week <= 4; week += 1) state = playWeek(state, (week - 1) % 2);
  return state;
}

beforeEach(() => {
  registerCustomPacks([]);
});

describe("영향 받은 학생 선택과 주간 반성·redo", () => {
  it("고른 학생을 저장하고 주간 반성·결산·redo에 올바르게 반영한다", () => {
    const storage = new MemoryStorage();
    const store = createStore(storage);
    store.startNewGame(4821, "영향 반");
    const game0 = store.getGame()!;
    const card = getDecisionCardForWeek(1, 0);
    store.applyDecision(card.id, card.options[0].id);
    const beforePick = store.getGame()!;
    store.pickImpactStudent("not-a-student");
    expect(store.getGame()!.impactPicks).toEqual([]);

    store.pickImpactStudent("s1");
    const picked = store.getGame()!;
    expect(picked.impactPicks).toEqual([{ week: 1, cardId: card.id, studentId: "s1" }]);
    expect(loadState(storage)!.impactPicks).toEqual([{ week: 1, cardId: card.id, studentId: "s1" }]);

    // 다시 하기 → 이번 주에 고른 학생은 사라진다.
    store.redoWeek();
    expect(store.getGame()!.impactPicks).toEqual([]);

    // 다시 고르고 1주차를 마치면 주간 반성에 학생 이름이 나온다.
    const cardAgain = getDecisionCardForWeek(1, 0);
    store.applyDecision(cardAgain.id, cardAgain.options[1].id);
    store.pickImpactStudent("s2");
    store.beginEvents();
    while (store.getGame()!.phase === "event") {
      const current = store.getGame()!;
      const event = getEventCardById(current.currentEventId!)!;
      const resolved = resolveEvent(event, getWeekDecisionTags(current));
      store.applyEvent(event.id, event.kind === "choice" ? resolved.options[0].id : undefined);
      store.advanceEvent();
    }
    const weekly = buildWeeklySummary(store.getGame()!);
    expect(weekly.impactPick).not.toBeNull();
    expect(weekly.impactPick!.studentId).toBe("s2");
    expect(weekly.impactPick!.name).toBe(game0.profiles.find((profile) => profile.id === "s2")!.name);
    expect(weekly.impactPick!.cardTitle).toBe(card.title);

    store.completeWeek({ tags: ["공정을 우선함"], memo: "1주차" });
    expect(store.getGame()!.week).toBe(2);
    expect(store.getGame()!.impactPicks).toEqual([{ week: 1, cardId: card.id, studentId: "s2" }]);

    // 2주차에 고른 학생은 다시 하기 때 사라지고, 1주차 기록은 남는다.
    const card2 = getDecisionCardForWeek(2, 0);
    store.applyDecision(card2.id, card2.options[0].id);
    store.pickImpactStudent("s3");
    expect(store.getGame()!.impactPicks.map((pick) => pick.week)).toEqual([1, 2]);
    store.redoWeek();
    expect(store.getGame()!.impactPicks).toEqual([{ week: 1, cardId: card.id, studentId: "s2" }]);
    expect(beforePick.impactPicks).toEqual([]);
  });

  it("결산의 타임라인과 영향 학생 기록을 만든다", () => {
    const finished = finishGame(4821);
    expect(finished.phase).toBe("finished");
    const withPick: GameState = {
      ...finished,
      impactPicks: [
        { week: 1, cardId: "seating-1", studentId: "s1" },
        { week: 3, cardId: "trip-3", studentId: "s4" },
        { week: 99 as Week, cardId: "bad", studentId: "s1" },
      ],
    };
    const ending = buildEnding(withPick);
    expect(ending.timeline).toHaveLength(4);
    expect(ending.timeline.map((item) => item.week)).toEqual([1, 2, 3, 4]);
    expect(ending.timeline.map((item) => item.theme)).toEqual([
      "우리 반의 첫 규칙",
      "모둠과 갈등",
      "행사와 예산",
      "마무리와 평가",
    ]);
    for (const week of ending.timeline) {
      expect(week.decision).not.toBeNull();
      expect(week.decision!.cardTitle.length).toBeGreaterThan(0);
      expect(week.decision!.optionLabel.length).toBeGreaterThan(0);
      expect(week.events).toHaveLength(2);
      expect(week.endMetrics).toEqual(ending.history.find((item) => item.week === week.week)!.metrics);
      expect(week.tags.length).toBeGreaterThan(0);
      expect(week.tags.length).toBeLessThanOrEqual(4);
    }
    expect(ending.timeline[0].startMetrics).toEqual(finished.initialMetrics);
    expect(ending.timeline[1].startMetrics).toEqual(ending.timeline[0].endMetrics);
    expect(ending.timeline[0].deltas).toEqual({
      participation: ending.timeline[0].endMetrics.participation - finished.initialMetrics.participation,
      safety: ending.timeline[0].endMetrics.safety - finished.initialMetrics.safety,
      fairness: ending.timeline[0].endMetrics.fairness - finished.initialMetrics.fairness,
      responsibility: ending.timeline[0].endMetrics.responsibility - finished.initialMetrics.responsibility,
    });
    expect(ending.impactPicks.map((pick) => pick.week)).toEqual([1, 3]);
    expect(ending.impactPicks[0].name).toBe(finished.profiles.find((profile) => profile.id === "s1")!.name);
    expect(ending.impactPicks[1].cardTitle.length).toBeGreaterThan(0);

    // 확장 미니 팩에서도 타임라인이 4주로 만들어진다.
    const exam = buildEnding(finishGame(7, "pack-exam"));
    expect(exam.timeline).toHaveLength(4);
    expect(exam.timeline.every((week) => week.decision && week.events.length === 2)).toBe(true);
  });

  it("기존 저장 상태에 impactPicks·readableSpacing 기본값을 채우고 잘못된 값은 거른다", () => {
    const raw = structuredClone(createGame(4821, "옛 반")) as unknown as Record<string, unknown>;
    delete raw.impactPicks;
    const migrated = migrateGameState(raw)!;
    expect(migrated.impactPicks).toEqual([]);

    const withBadPicks = {
      ...raw,
      impactPicks: [
        { week: 1, cardId: "seating-1", studentId: "s1" },
        { week: 9, cardId: "seating-1", studentId: "s1" },
        { week: 1, cardId: "seating-1", studentId: "nobody" },
        "bad",
      ],
    };
    expect(migrateGameState(withBadPicks)!.impactPicks).toEqual([{ week: 1, cardId: "seating-1", studentId: "s1" }]);

    expect(sanitizeSettings({ theme: "dark" })).toEqual({ ...DEFAULT_SETTINGS, theme: "dark" });
    expect(sanitizeSettings({ ...DEFAULT_SETTINGS, readableSpacing: true }).readableSpacing).toBe(true);
    expect(sanitizeSettings({ ...DEFAULT_SETTINGS, readableSpacing: "yes" }).readableSpacing).toBe(false);

    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEYS.settings, JSON.stringify({ fontSize: "lg", theme: "dark" }));
    expect(loadSettings(storage)).toEqual({ ...DEFAULT_SETTINGS, fontSize: "lg", theme: "dark" });
  });
});

describe("관찰 메모·백업 상태·저장 용량", () => {
  it("관찰 메모를 줄바꿈과 함께 저장하고 읽는다", () => {
    const storage = new MemoryStorage();
    expect(loadLessonNotes(storage)).toBe("");
    const text = "1모둠: 공정함을 고민함\n2모둠:\t조용한 친구가 발표함\u0000";
    expect(saveLessonNotes(text, storage)).toBe(true);
    expect(loadLessonNotes(storage)).toBe("1모둠: 공정함을 고민함\n2모둠:\t조용한 친구가 발표함 ");
    expect(saveLessonNotes("가".repeat(6000), storage)).toBe(true);
    expect(loadLessonNotes(storage).length).toBe(5000);
    storage.setItem(STORAGE_KEYS.lessonNotes, "{broken");
    expect(loadLessonNotes(storage)).toBe("");
    expect(loadLessonNotes(null)).toBe("");
    expect(saveLessonNotes("메모", null)).toBe(false);
  });

  it("마지막 백업 시각을 저장하고 내보내기 때 기록한다", () => {
    const storage = new MemoryStorage();
    expect(loadLastBackupAt(storage)).toBeNull();
    expect(saveLastBackupAt("not-a-date", storage)).toBe(false);
    const iso = "2026-12-30T09:00:00.000Z";
    expect(saveLastBackupAt(iso, storage)).toBe(true);
    expect(loadLastBackupAt(storage)).toBe(iso);
    storage.setItem(STORAGE_KEYS.lastBackupAt, JSON.stringify("garbage"));
    expect(loadLastBackupAt(storage)).toBeNull();

    const store = createStore(storage);
    expect(store.getBackupInfo().lastBackupAt).toBeNull();
    store.startNewGame(1, "백업 상태 반");
    const before = store.getBackupInfo().usageBytes;
    expect(before).toBeGreaterThan(0);
    store.exportBackup();
    const after = store.getBackupInfo();
    expect(after.lastBackupAt).not.toBeNull();
    expect(after.usageBytes).toBeGreaterThanOrEqual(before);
    expect(loadLastBackupAt(storage)).toBe(after.lastBackupAt);
  });

  it("저장 용량을 재고 전체 삭제 때 관찰 메모·백업 시각도 지운다", () => {
    const storage = new MemoryStorage();
    expect(measureStorageUsage(storage)).toBe(0);
    expect(measureStorageUsage(null)).toBe(0);
    storage.setItem(STORAGE_KEYS.lessonNotes, JSON.stringify("메모"));
    storage.setItem(STORAGE_KEYS.lastBackupAt, JSON.stringify("2026-12-30T00:00:00.000Z"));
    const usage = measureStorageUsage(storage);
    expect(usage).toBeGreaterThan(20);
    clearAllData(storage);
    expect(measureStorageUsage(storage)).toBe(0);
    expect(storage.map.size).toBe(0);
  });

  it("백업 안내 문구와 용량 표시를 만든다", () => {
    expect(formatByteSize(0)).toBe("0 B");
    expect(formatByteSize(1023)).toBe("1023 B");
    expect(formatByteSize(1536)).toBe("1.5 KB");
    expect(formatByteSize(2 * 1024 * 1024)).toBe("2.00 MB");
    expect(formatByteSize(-10)).toBe("0 B");

    const now = new Date("2026-12-30T12:00:00.000Z");
    const never = getBackupReminder(null, now);
    expect(never).toMatchObject({ days: null, stale: true });
    expect(never.message).toContain("아직 백업하지 않았어요");
    expect(getBackupReminder("garbage", now).stale).toBe(true);
    expect(getBackupReminder("2026-12-30T08:00:00.000Z", now)).toMatchObject({ days: 0, stale: false });
    expect(getBackupReminder("2026-12-30T08:00:00.000Z", now).message).toBe("오늘 백업했어요.");
    expect(getBackupReminder("2026-12-24T13:00:00.000Z", now)).toMatchObject({ days: 5, stale: false });
    const stale = getBackupReminder("2026-12-23T12:00:00.000Z", now);
    expect(stale).toMatchObject({ days: 7, stale: true });
    expect(stale.message).toContain("7일이 지났으니");
    // 미래 시각은 0일로 다룬다.
    expect(getBackupReminder("2027-01-01T00:00:00.000Z", now)).toMatchObject({ days: 0, stale: false });
  });
});

describe("교사용 팩 편집 폼 도우미", () => {
  it("짧은 4주·긴 4주 템플릿을 만들고 ID가 겹치지 않는다", () => {
    const short = clonePackAsCustom(builtIn("pack-exam"), []);
    expect(short.packId).toBe("custom-exam");
    expect(short.kind).toBe("mini");
    expect(short.title).toContain("(사본)");
    expect(validateCustomPack(short).ok).toBe(true);

    const short2 = clonePackAsCustom(builtIn("pack-exam"), ["custom-exam"]);
    expect(short2.packId).toBe("custom-exam-2");
    expect(validateCustomPack(short2).ok).toBe(true);

    // 기본 팩(16장, 3지선다)을 긴 4주 사용자 팩 템플릿으로 복제해도 검증을 통과한다.
    const long = clonePackAsCustom(builtIn("core"), ["custom-core"]);
    expect(long.packId).toBe("custom-core-2");
    expect(long.kind).toBe("mini");
    expect(long.decisionCards).toHaveLength(16);
    expect(long.decisionCards.every((card) => card.options.length === 3)).toBe(true);
    expect(validateCustomPack(long).ok).toBe(true);
  });

  it("카드를 추가·삭제하고 주차당 1~4장 규칙을 지킨다", () => {
    const base = builtIn("pack-first-week");
    const added = addCardForWeek(base, 1);
    expect(added.cardId).not.toBe("");
    expect(added.pack.decisionCards.filter((card) => card.week === 1)).toHaveLength(2);
    expect(added.pack.decisionCards.filter((card) => card.week === 1)[1].id).toBe(added.cardId);
    expect(validateCustomPack({ ...added.pack, packId: "custom-added" }).ok).toBe(true);

    let four = added.pack;
    four = addCardForWeek(four, 1).pack;
    four = addCardForWeek(four, 1).pack;
    expect(four.decisionCards.filter((card) => card.week === 1)).toHaveLength(4);
    const blocked = addCardForWeek(four, 1);
    expect(blocked.pack.decisionCards.filter((card) => card.week === 1)).toHaveLength(4);

    const removed = removeCardFromWeek(four, added.cardId);
    expect(removed.decisionCards.filter((card) => card.week === 1)).toHaveLength(3);
    expect(validateCustomPack({ ...removed, packId: "custom-removed" }).ok).toBe(true);
    // 마지막 한 장은 지울 수 없다.
    const oneCard = builtIn("pack-first-week");
    expect(removeCardFromWeek(oneCard, "fw-d1").decisionCards).toHaveLength(4);
    expect(removeCardFromWeek(oneCard, "missing").decisionCards).toHaveLength(4);
  });

  it("효과 규칙의 대상과 조건을 바꾼다", () => {
    const pack = builtIn("core");
    const rule: EffectRule = { metric: "safety", base: 3, appliesTo: "all", reason: "테스트 이유" };
    expect(ruleTargetOf(rule)).toBe("all");
    applyRuleTarget(rule, "condition", pack);
    expect(rule.appliesTo).toBe("condition");
    expect(rule.per).toBeDefined();
    expect(ruleTargetOf(rule)).toBe("condition");
    expect(ruleConditionKind(rule)).toBe("student");

    setRuleCondition(rule, "relation", pack, "awkward");
    expect(rule.per).toEqual({ relation: "awkward" });
    expect(ruleConditionKind(rule)).toBe("relation");

    setRuleCondition(rule, "note", pack, "  조용  ");
    expect(rule.per).toEqual({ noteIncludes: "조용" });
    expect(ruleConditionKind(rule)).toBe("note");
    setRuleCondition(rule, "note", pack, "");
    expect(rule.per).toEqual({ noteIncludes: "조용" });

    setRuleCondition(rule, "student", pack, "s4");
    expect(rule.per).toEqual({ studentId: "s4" });
    expect(ruleConditionKind(rule)).toBe("student");

    applyRuleTarget(rule, "selected", pack);
    expect(rule.appliesTo).toBe("selected");
    expect(rule.per).toBeUndefined();
    applyRuleTarget(rule, "all", pack);
    expect(rule.appliesTo).toBe("all");
    expect(rule.per).toBeUndefined();
  });

  it("폼에서 고친 내용을 검증·JSON 왕복해도 그대로 유지된다", () => {
    const pack = clonePackAsCustom(builtIn("pack-first-week"), []);
    const card = pack.decisionCards[0];
    card.title = "첫인사, 함께 이름 외우기";
    card.category = "praise";
    card.situation = `${card.situation} 모두가 한 번씩 이름을 불러 주는 시간을 두었어요.`;
    card.question = "첫인사와 이름 외우기, 어떤 방법이 좋을까요?";
    card.reflectionPrompt = "새 친구에게 먼저 다가가려면 무엇이 필요할까요?";
    const option = card.options[0];
    option.label = "짝과 함께 이름 빙고";
    option.detail = "짝과 번갈아 이름을 불러 빙고를 완성해요.";
    option.tags = ["배려", "참여", "게임"];
    option.effects[0].metric = "safety";
    option.effects[0].base = 4;
    option.effects[0].reason = "짝과 함께라 낯선 친구에게도 말을 걸어요.";
    applyRuleTarget(option.effects[0], "condition", pack);
    setRuleCondition(option.effects[0], "note", pack, "긴장");
    option.studentReactions[0].text = "짝과 함께라 첫 이름을 묻기 쉬웠어요.";

    const checked = validateCustomPack(pack);
    expect(checked.ok, checked.errors.join("\n")).toBe(true);
    const roundTrip = validateCustomPack(JSON.parse(JSON.stringify(pack)));
    expect(roundTrip.ok).toBe(true);
    expect(roundTrip.pack).toEqual(pack);

    // 밸런스 참고 문구는 한쪽으로 치우친 선택지를 친절하게 알려 준다.
    const skewed = clonePackAsCustom(builtIn("pack-first-week"), []);
    skewed.decisionCards[0].options[0].effects = [
      { metric: "participation", base: 4, appliesTo: "all", reason: "모두 즐겁게 참여해요." },
    ];
    const messages = balanceMessagesForCard(skewed, skewed.decisionCards[0].id);
    expect(messages.length).toBeGreaterThan(0);
    expect(messages[0]).toContain(skewed.decisionCards[0].options[0].label);
    expect(messages[0]).toContain("모든 지표가 유리");
    expect(validateCustomPack(skewed).ok).toBe(true);
    expect(balanceMessagesForCard(builtIn("pack-exam"), "no-such-card")).toEqual([]);
  });
});
