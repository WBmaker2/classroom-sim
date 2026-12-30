import { describe, expect, it } from "vitest";
import { PACKS } from "../../src/data/content.ts";
import { analyzePackBalance, cardSpread, weightedOptionEffects } from "../../src/domain/balance.ts";
import { makeMetrics } from "../../src/domain/metrics.ts";
import type { ContentPack, DecisionCard } from "../../src/domain/types.ts";

describe("콘텐츠 밸런스", () => {
  it("기본 팩과 확장 팩의 모든 의사결정 선택지는 지표가 한쪽으로만 쏠리지 않는다", () => {
    for (const pack of PACKS) {
      const report = analyzePackBalance(pack);
      expect(report.flags, pack.packId).toEqual([]);
      expect(report.ok).toBe(true);
      expect(report.optionsChecked).toBeGreaterThanOrEqual(8);
      for (const option of report.options) {
        const values = Object.values(option.weighted);
        expect(values.some((value) => value > 0), `${pack.packId}:${option.cardId}:${option.optionId}`).toBe(true);
        expect(values.some((value) => value < 0), `${pack.packId}:${option.cardId}:${option.optionId}`).toBe(true);
      }
    }
  });

  it("대상 학생 수와 배율을 반영해 가중 효과를 계산한다", () => {
    const pack = PACKS[0];
    const card: DecisionCard = {
      id: "test-balance",
      week: 1,
      category: "rules",
      title: "테스트",
      situation: "테스트",
      question: "테스트?",
      focusStudentIds: ["s1", "s2"],
      options: [
        {
          id: "a",
          label: "선택",
          detail: "설명",
          tags: ["테스트"],
          effects: [
            { metric: "fairness", base: 2, appliesTo: "all", reason: "전체" },
            { metric: "safety", base: -3, per: { noteIncludes: "조긴" }, reason: "조건" },
            { metric: "safety", base: -2, per: { noteIncludes: "조용" }, reason: "조건2" },
            { metric: "participation", base: 4, multiplier: 0.5, appliesTo: "all", reason: "배율" },
            { metric: "responsibility", base: 5, appliesTo: "selected", reason: "선택" },
          ],
          studentReactions: [
            { studentId: "s1", text: "반응1" },
            { studentId: "s2", text: "반응2" },
          ],
        },
      ],
    };
    const weighted = weightedOptionEffects(card.options[0], card, pack.students);
    // fairness 2*8=16, safety -2*(s3,s8)=-4, participation 4*0.5*8=16, responsibility 5*2=10
    expect(weighted).toEqual(makeMetrics(16, -4, 16, 10));
  });

  it("모든 지표가 유리한 선택지를 찾아 경고한다", () => {
    const pack: ContentPack = structuredClone(PACKS[1]);
    const card = pack.decisionCards[0];
    card.options[0].effects = [
      { metric: "participation", base: 3, appliesTo: "all", reason: "좋아요" },
      { metric: "safety", base: 3, appliesTo: "all", reason: "좋아요" },
      { metric: "fairness", base: 3, appliesTo: "all", reason: "좋아요" },
      { metric: "responsibility", base: 3, appliesTo: "all", reason: "좋아요" },
    ];
    const report = analyzePackBalance(pack);
    expect(report.ok).toBe(false);
    expect(report.flags.some((flag) => flag.includes(card.id) && flag.includes("모든 지표가 유리"))).toBe(true);
  });

  it("모든 지표가 불리한 선택지와 변화가 한 방향뿐인 선택지도 찾아낸다", () => {
    const pack: ContentPack = structuredClone(PACKS[1]);
    const card = pack.decisionCards[1];
    card.options[0].effects = [
      { metric: "participation", base: -2, appliesTo: "all", reason: "나빠요" },
      { metric: "safety", base: -2, appliesTo: "all", reason: "나빠요" },
      { metric: "fairness", base: -2, appliesTo: "all", reason: "나빠요" },
      { metric: "responsibility", base: -2, appliesTo: "all", reason: "나빠요" },
    ];
    card.options[1].effects = [{ metric: "fairness", base: 2, appliesTo: "all", reason: "한 방향" }];
    const report = analyzePackBalance(pack);
    expect(report.flags.some((flag) => flag.includes("모든 지표가 불리"))).toBe(true);
    expect(report.flags.some((flag) => flag.includes("한 방향에만 치우쳐"))).toBe(true);
  });

  it("카드별 선택지 효과를 요약한다", () => {
    const card = PACKS[0].decisionCards[0];
    const spread = cardSpread(card, PACKS[0].students);
    expect(Object.keys(spread)).toEqual(card.options.map((option) => option.id));
  });
});
