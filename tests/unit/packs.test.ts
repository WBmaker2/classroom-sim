import { beforeEach, describe, expect, it } from "vitest";
import { PACKS } from "../../src/data/content.ts";
import { getDecisionCardForWeek, createGame, getWeekTheme } from "../../src/domain/content.ts";
import { advanceFromEventResult, applyDecision, applyEvent, beginEvents, completeWeek } from "../../src/domain/engine.ts";
import {
  DIFFICULTY_LABELS,
  getAllPacks,
  getBuiltInPacks,
  getCustomPacks,
  getPackById,
  getWeekDescriptionForPack,
  getWeekThemeForPack,
  isBuiltinPackId,
  packDifficultyLabel,
  registerCustomPacks,
  validateCustomPack,
} from "../../src/domain/packs.ts";
import { buildEnding } from "../../src/domain/reflection.ts";
import { validateContentPack } from "../../src/domain/validate.ts";
import type { ContentPack } from "../../src/domain/types.ts";

function clonePack(packId: string): ContentPack {
  return structuredClone(PACKS.find((pack) => pack.packId === packId)!);
}

beforeEach(() => {
  registerCustomPacks([]);
});

describe("확장 시나리오 팩", () => {
  it("기본 팩 1종과 확장 미니 팩 4종이 모두 검증을 통과한다", () => {
    expect(PACKS).toHaveLength(5);
    expect(PACKS[0].packId).toBe("core");
    expect(PACKS[0].kind).toBe("core");
    for (const pack of PACKS) {
      const result = validateContentPack(pack);
      expect(result.errors, pack.packId).toEqual([]);
      expect(pack.weekThemes && Object.keys(pack.weekThemes)).toHaveLength(4);
      expect(pack.weekDescriptions && Object.keys(pack.weekDescriptions)).toHaveLength(4);
      expect(pack.description).toBeTruthy();
      expect(pack.difficulty && DIFFICULTY_LABELS[pack.difficulty]).toBeTruthy();
    }
    const expansions = PACKS.slice(1);
    expect(expansions.map((pack) => pack.packId)).toEqual(["pack-first-week", "pack-exam", "pack-field-trip", "pack-online"]);
    for (const pack of expansions) {
      expect(pack.kind).toBe("mini");
      expect(pack.decisionCards).toHaveLength(4);
      expect(pack.eventCards).toHaveLength(8);
      for (const week of [1, 2, 3, 4] as const) {
        expect(pack.decisionCards.filter((card) => card.week === week)).toHaveLength(1);
        expect(pack.eventCards.filter((card) => card.week === week)).toHaveLength(2);
      }
      // 모든 선택지에 반응 3개가 채워져 있다.
      for (const card of [...pack.decisionCards, ...pack.eventCards]) {
        for (const option of card.options) expect(option.studentReactions).toHaveLength(3);
      }
    }
  });

  it("팩 ID로 카드·주제를 조회하고 없는 팩은 기본 팩으로 되돌린다", () => {
    const exam = getPackById("pack-exam");
    expect(exam.title).toBe("시험 기간");
    expect(getWeekThemeForPack(exam, 1)).toContain("시험");
    expect(getDecisionCardForWeek(1, 0, "pack-exam").id.startsWith("ex-")).toBe(true);
    expect(getWeekTheme(1, "pack-exam")).toBe(getWeekThemeForPack(exam, 1));
    expect(getWeekThemeForPack(exam, 1).length).toBeGreaterThan(0);
    expect(getWeekDescriptionForPack(exam, 1).length).toBeGreaterThan(5);
    expect(getPackById("does-not-exist").packId).toBe("core");
    expect(packDifficultyLabel(exam)).toBe("중1~3");
    expect(isBuiltinPackId("pack-online")).toBe(true);
    expect(isBuiltinPackId("custom-x")).toBe(false);
  });

  it("확장 미니 팩으로 새 학급을 시작하면 그 팩의 카드·질문·이야기로 진행된다", () => {
    const game = createGame(77, "시험 반", undefined, "pack-exam");
    expect(game.packId).toBe("pack-exam");
    expect(game.pendingCardId!.startsWith("ex-")).toBe(true);

    const card = getDecisionCardForWeek(1, 0, "pack-exam");
    const option = card.options[0];
    let state = applyDecision(game, card, option.id).state;
    state = beginEvents(state);
    expect(state.pendingEventIds.every((id) => id.startsWith("ex-"))).toBe(true);
    // 사건 2장을 자동/선택으로 처리한다.
    for (let i = 0; i < 2; i += 1) {
      const event = getPackById("pack-exam").eventCards.find((item) => item.id === state.currentEventId)!;
      const applied = applyEvent(state, event, event.kind === "choice" ? event.options[0].id : undefined);
      state = advanceFromEventResult(applied.state);
    }
    expect(state.phase).toBe("weekSummary");
    const finished = completeWeek(state, { tags: ["공정을 우선함"], memo: "첫 주" });
    expect(finished.week).toBe(2);
    expect(finished.pendingCardId!.startsWith("ex-")).toBe(true);
    expect(finished.pendingCardId).toBe(getDecisionCardForWeek(2, 0, "pack-exam").id);

    // 4주를 마치면 확장 팩의 최종 성찰 질문이 들어간다.
    let cursor = finished;
    for (const week of [2, 3, 4] as const) {
      const currentCard = getDecisionCardForWeek(week, 0, "pack-exam");
      let next = applyDecision(cursor, currentCard, currentCard.options[0].id).state;
      next = { ...next, phase: "weekSummary" };
      cursor = completeWeek(next, { tags: [], memo: "" });
    }
    expect(cursor.phase).toBe("finished");
    expect(cursor.finalReflection.map((item) => item.q)).toEqual(getPackById("pack-exam").finalReflectionQuestions);
    const ending = buildEnding(cursor);
    expect(ending.finalReflection.map((item) => item.q)).toEqual(getPackById("pack-exam").finalReflectionQuestions);
    expect(ending.choices.every((choice) => choice.cardId.startsWith("ex-"))).toBe(true);
  });
});

describe("사용자 팩 검증·레지스트리", () => {
  it("미니 팩을 복제해 custom- ID로 바꾸면 사용자 팩으로 통과한다", () => {
    const custom = clonePack("pack-first-week");
    custom.packId = "custom-my-first-week";
    custom.title = "우리 반 첫 주 변형";
    const result = validateCustomPack(custom);
    expect(result.ok).toBe(true);
    expect(result.pack?.packId).toBe("custom-my-first-week");
    expect(getCustomPacks()).toHaveLength(0);

    registerCustomPacks([custom]);
    expect(getCustomPacks().map((pack) => pack.packId)).toEqual(["custom-my-first-week"]);
    expect(getAllPacks()).toHaveLength(6);
    expect(getPackById("custom-my-first-week").title).toBe("우리 반 첫 주 변형");
    expect(packDifficultyLabel(custom)).toBe("초5~6");
  });

  it("custom- ID가 아니거나 kind가 mini가 아니면 사용자 팩으로 받지 않는다", () => {
    const badId = clonePack("pack-exam");
    badId.packId = "my-pack";
    expect(validateCustomPack(badId).ok).toBe(false);
    expect(validateCustomPack(badId).errors.join("\n")).toContain("custom-");

    const coreKind = clonePack("core");
    coreKind.packId = "custom-full-core";
    expect(validateCustomPack(coreKind).ok).toBe(false);
    expect(validateCustomPack(coreKind).errors.join("\n")).toContain("mini");

    const broken = clonePack("pack-exam");
    broken.packId = "custom-broken";
    broken.decisionCards[0].options[0].effects = [];
    expect(validateCustomPack(broken).ok).toBe(false);
    expect(validateCustomPack(null).ok).toBe(false);

    // 레지스트리는 잘못된 항목을 조용히 걸러 낸다.
    registerCustomPacks([badId, coreKind, { packId: "custom-broken" }, "nope"]);
    expect(getCustomPacks()).toEqual([]);
    registerCustomPacks([broken]);
    expect(getCustomPacks()).toEqual([]);
  });

  it("기본 팩 목록과 확장 팩의 주차 설명이 비어 있지 않다", () => {
    expect(getBuiltInPacks()).toHaveLength(5);
    for (const pack of getBuiltInPacks()) {
      for (const week of [1, 2, 3, 4] as const) {
        expect(getWeekThemeForPack(pack, week).length).toBeGreaterThan(0);
        expect(getWeekDescriptionForPack(pack, week).length).toBeGreaterThan(5);
      }
    }
  });
});
