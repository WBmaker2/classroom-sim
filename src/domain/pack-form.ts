// 교사용 팩 편집 폼에서 쓰는 순수 도우미: 템플릿 복제, 카드 추가·삭제, 효과 규칙 대상 변경, 밸런스 경고.

import { analyzePackBalance } from "./balance.ts";
import type { ContentPack, DecisionCard, EffectRule, Week } from "./types.ts";

export type RuleTarget = "all" | "condition" | "selected";
export type RuleConditionKind = "student" | "relation" | "note";

/** 기본 팩을 교사용 사용자 팩 템플릿(미니)으로 복제한다. core를 복제하면 4주 긴 템플릿(16장)이 된다. */
export function clonePackAsCustom(source: ContentPack, existingCustomIds: Iterable<string>): ContentPack {
  const existing = new Set(existingCustomIds);
  const clone = structuredClone(source);
  const baseSuffix = source.packId.replace(/^(pack|custom)-/, "") || "my-pack";
  let candidate = `custom-${baseSuffix}`;
  let counter = 2;
  while (existing.has(candidate)) {
    candidate = `custom-${baseSuffix}-${counter}`;
    counter += 1;
  }
  clone.packId = candidate;
  clone.kind = "mini";
  clone.title = `${source.title.slice(0, 18)} (사본)`.slice(0, 30);
  clone.description = source.description
    ? `${source.description.slice(0, 130)} (교사용 편집본)`
    : "교사가 직접 편집한 미니 시나리오 팩이에요.";
  return clone;
}

/** 새 카드 id가 팩 안의 어떤 카드와도 겹치지 않게 만든다. */
export function nextCardId(pack: Pick<ContentPack, "packId" | "decisionCards" | "eventCards">, week: Week): string {
  const ids = new Set([...pack.decisionCards.map((card) => card.id), ...pack.eventCards.map((card) => card.id)]);
  let counter = pack.decisionCards.length + 1;
  let candidate = `${pack.packId.slice(0, 12)}-w${week}-${counter}`;
  while (ids.has(candidate)) {
    counter += 1;
    candidate = `${pack.packId.slice(0, 12)}-w${week}-${counter}`;
  }
  return candidate;
}

/** 해당 주차의 마지막 카드를 본떠 새 의사결정 카드를 한 장 추가한 팩 복사본을 돌려준다. */
export function addCardForWeek(
  pack: ContentPack,
  week: Week,
): { pack: ContentPack; cardId: string } {
  const existing = pack.decisionCards.filter((card) => card.week === week);
  if (existing.length >= 4) return { pack, cardId: existing[existing.length - 1]?.id ?? "" };
  const template = existing[existing.length - 1] ?? pack.decisionCards[0];
  const clone = structuredClone(pack);
  let insertAt = clone.decisionCards.length;
  for (let i = clone.decisionCards.length - 1; i >= 0; i -= 1) {
    if (clone.decisionCards[i].week === week) {
      insertAt = i + 1;
      break;
    }
  }
  const id = nextCardId(clone, week);
  const title = `${template.title} (추가)`.slice(0, 30);
  const newCard: DecisionCard = {
    ...structuredClone(template),
    id,
    week,
    title,
    options: template.options.map((option) => ({
      ...structuredClone(option),
      id: option.id,
    })),
  };
  clone.decisionCards.splice(insertAt, 0, newCard);
  return { pack: clone, cardId: id };
}

/** 해당 주차에 카드가 2장 이상일 때만 카드를 지운다. */
export function removeCardFromWeek(pack: ContentPack, cardId: string): ContentPack {
  const target = pack.decisionCards.find((card) => card.id === cardId);
  if (!target) return pack;
  const count = pack.decisionCards.filter((card) => card.week === target.week).length;
  if (count <= 1) return pack;
  const clone = structuredClone(pack);
  clone.decisionCards = clone.decisionCards.filter((card) => card.id !== cardId);
  return clone;
}

/** 효과 규칙이 가리키는 대상을 폼에서 고른 값으로 바꾼다. */
export function applyRuleTarget(rule: EffectRule, target: RuleTarget, pack: ContentPack): void {
  if (target === "all") {
    rule.appliesTo = "all";
    delete rule.per;
    return;
  }
  if (target === "selected") {
    rule.appliesTo = "selected";
    delete rule.per;
    return;
  }
  rule.appliesTo = "condition";
  if (!rule.per) {
    const first = pack.students[0];
    rule.per = first ? { studentId: first.id } : { noteIncludes: "조용" };
  }
}

/** 효과 규칙의 조건 종류를 읽는다. 기존 데이터의 per 조건도 함께 해석한다. */
export function ruleTargetOf(rule: EffectRule): RuleTarget {
  if (rule.appliesTo === "selected") return "selected";
  if (rule.appliesTo === "condition" || rule.per) return "condition";
  return "all";
}

export function ruleConditionKind(rule: EffectRule): RuleConditionKind {
  if (rule.per?.studentId !== undefined) return "student";
  if (rule.per?.relation !== undefined) return "relation";
  return "note";
}

/** 조건 종류를 바꾸고 기본 조건 값을 채운다. */
export function setRuleCondition(rule: EffectRule, kind: RuleConditionKind, pack: ContentPack, value?: string): void {
  rule.appliesTo = "condition";
  if (kind === "student") {
    const studentId = value && pack.students.some((student) => student.id === value) ? value : pack.students[0]?.id ?? "s1";
    rule.per = { studentId };
  } else if (kind === "relation") {
    rule.per = { relation: value === "awkward" ? "awkward" : "close" };
  } else {
    const noteIncludes = (value ?? "").trim().slice(0, 20) || "조용";
    rule.per = { noteIncludes };
  }
}

/** 현재 카드에서 밸런스가 한쪽으로 치우친 선택지를 친절한 문장으로 돌려준다. */
export function balanceMessagesForCard(pack: ContentPack, cardId: string): string[] {
  const report = analyzePackBalance(pack);
  const messages: string[] = [];
  for (const option of report.options) {
    if (option.cardId !== cardId) continue;
    for (const flag of option.flags) {
      const idx = flag.indexOf(": ");
      const detail = idx >= 0 ? flag.slice(idx + 2) : flag;
      messages.push(`${option.optionLabel}: ${detail}`);
    }
  }
  return messages;
}

/** 밸런스 참고 문구가 전체 팩에서 몇 곳인지 센다. */
export function balanceFlagCount(pack: ContentPack): number {
  return analyzePackBalance(pack).flags.length;
}
