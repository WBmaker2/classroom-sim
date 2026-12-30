import { describe, expect, it } from "vitest";
import { CONTENT_PACK } from "../../src/data/content.ts";
import { validateContentPack } from "../../src/domain/validate.ts";
import type { ContentPack } from "../../src/domain/types.ts";

function clonePack(): ContentPack {
  return structuredClone(CONTENT_PACK);
}

describe("콘텐츠 검증", () => {
  it("실제 콘텐츠 팩은 모든 규칙을 통과한다", () => {
    const result = validateContentPack(CONTENT_PACK);
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it("학생 수와 ID 중복을 잡는다", () => {
    const tooFew = clonePack();
    tooFew.students.pop();
    expect(validateContentPack(tooFew).errors.join("\n")).toContain("학생은 8명");

    const duplicate = clonePack();
    duplicate.students[1].id = duplicate.students[0].id;
    expect(validateContentPack(duplicate).ok).toBe(false);
  });

  it("관계의 자기 참조와 없는 학생을 잡는다", () => {
    const self = clonePack();
    self.students[0].relation = [{ studentId: self.students[0].id, kind: "close" }];
    expect(validateContentPack(self).errors.join("\n")).toContain("자기 자신");

    const missing = clonePack();
    missing.students[0].relation = [{ studentId: "s99", kind: "close" }];
    expect(validateContentPack(missing).errors.join("\n")).toContain("없는 학생");
  });

  it("카드 수와 주차 분포를 잡는다", () => {
    const missingCard = clonePack();
    missingCard.decisionCards.pop();
    expect(validateContentPack(missingCard).errors.join("\n")).toContain("의사결정 카드는 16장");

    const wrongWeek = clonePack();
    wrongWeek.decisionCards[0].week = 2;
    expect(validateContentPack(wrongWeek).errors.join("\n")).toContain("1주차 의사결정 카드는 4장");

    const missingEvent = clonePack();
    missingEvent.eventCards.pop();
    expect(validateContentPack(missingEvent).errors.join("\n")).toContain("사건 카드는 8장");
  });

  it("선택지 수·효과·반응 규칙을 잡는다", () => {
    const oneOption = clonePack();
    oneOption.decisionCards[0].options = [oneOption.decisionCards[0].options[0]];
    expect(validateContentPack(oneOption).errors.join("\n")).toContain("선택지는 2~4개");

    const noEffects = clonePack();
    noEffects.decisionCards[0].options[0].effects = [];
    expect(validateContentPack(noEffects).errors.join("\n")).toContain("효과 규칙");

    const oneReaction = clonePack();
    oneReaction.decisionCards[0].options[0].studentReactions =
      oneReaction.decisionCards[0].options[0].studentReactions.slice(0, 1);
    expect(validateContentPack(oneReaction).errors.join("\n")).toContain("반응은 2~3개");

    const longLabel = clonePack();
    longLabel.decisionCards[0].options[0].label = "가".repeat(31);
    expect(validateContentPack(longLabel).errors.join("\n")).toContain("선택지 이름");
  });

  it("관찰 사건은 선택지 1개, 선택 사건은 2~3개여야 한다", () => {
    const auto = clonePack().eventCards.find((card) => card.kind === "auto")!;
    const choice = clonePack().eventCards.find((card) => card.kind === "choice")!;
    expect(auto).toBeTruthy();
    expect(choice).toBeTruthy();

    const brokenAuto = clonePack();
    brokenAuto.eventCards.find((card) => card.kind === "auto")!.options.push(
      structuredClone(brokenAuto.eventCards.find((card) => card.kind === "choice")!.options[0]),
    );
    expect(validateContentPack(brokenAuto).errors.join("\n")).toContain("관찰 사건은 선택지 1개");
  });

  it("사건 변형 태그가 그 주 결정 태그에 없으면 잡는다", () => {
    const broken = clonePack();
    const event = broken.eventCards.find((card) => card.variants && card.variants.length > 0)!;
    event.variants![0].whenTag = "존재하지않는태그";
    expect(validateContentPack(broken).errors.join("\n")).toContain("변형 태그");
  });

  it("금칙어·문자열 길이·민감도·초기 지표를 잡는다", () => {
    const forbidden = clonePack();
    forbidden.decisionCards[0].situation = `${forbidden.decisionCards[0].situation} 문제아`;
    expect(validateContentPack(forbidden).errors.join("\n")).toContain("금칙어");

    const longSituation = clonePack();
    longSituation.decisionCards[0].situation = "가".repeat(221);
    expect(validateContentPack(longSituation).errors.join("\n")).toContain("상황 설명");

    const longReason = clonePack();
    longReason.decisionCards[0].options[0].effects[0].reason = "가".repeat(61);
    expect(validateContentPack(longReason).errors.join("\n")).toContain("이유 문장");

    const badSensitivity = clonePack();
    badSensitivity.students[0].sensitivity = { participation: 1.5 };
    expect(validateContentPack(badSensitivity).errors.join("\n")).toContain("민감도");

    const badInitial = clonePack();
    badInitial.students[0].initial.participation = 101;
    expect(validateContentPack(badInitial).errors.join("\n")).toContain("초기 지표");
  });

  it("성찰 질문 구성을 확인한다", () => {
    const broken = clonePack() as unknown as { weeklyReflectionQuestions: Record<string, unknown>; finalReflectionQuestions: string[] };
    broken.finalReflectionQuestions = ["하나", "둘"];
    expect(validateContentPack(broken).errors.join("\n")).toContain("최종 성찰 질문은 3개");
  });

  it("잘못된 객체를 안전하게 거부한다", () => {
    expect(validateContentPack(null).ok).toBe(false);
    expect(validateContentPack({ version: 2 }).ok).toBe(false);
    expect(validateContentPack("not a pack").ok).toBe(false);
  });
});
