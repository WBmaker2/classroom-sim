// 콘텐츠 밸런스 점검: 의사결정 선택지가 모든 지표에서 유리하거나 불리해 '정답/오답'처럼 보이지 않는지 확인한다.

import { METRIC_KEYS, makeMetrics } from "./metrics.ts";
import type { ContentPack, DecisionCard, DecisionOption, EffectRule, Metrics, StudentProfile } from "./types.ts";

export type OptionBalance = {
  cardId: string;
  cardTitle: string;
  optionId: string;
  optionLabel: string;
  weighted: Metrics;
  flags: string[];
};

export type BalanceReport = {
  ok: boolean;
  optionsChecked: number;
  flags: string[];
  options: OptionBalance[];
};

function matchesPer(profile: StudentProfile, rule: EffectRule): boolean {
  const per = rule.per;
  if (!per) return true;
  if (per.studentId !== undefined && profile.id !== per.studentId) return false;
  if (per.relation !== undefined && !profile.relation.some((relation) => relation.kind === per.relation)) return false;
  if (per.noteIncludes !== undefined && !profile.note.includes(per.noteIncludes)) return false;
  return true;
}

function targetCount(rule: EffectRule, card: DecisionCard, profiles: readonly StudentProfile[]): number {
  if (rule.appliesTo === "all") return profiles.length;
  if (rule.appliesTo === "selected") return card.focusStudentIds?.length ?? 0;
  if (rule.appliesTo === "condition" || rule.per) {
    return profiles.filter((profile) => matchesPer(profile, rule)).length;
  }
  return profiles.length;
}

/** 선택지 하나의 지표별 가중 효과 합(대상 학생 수 × 기본값 × 배율). 민감도는 1로 둔 경향치다. */
export function weightedOptionEffects(option: DecisionOption, card: DecisionCard, profiles: readonly StudentProfile[]): Metrics {
  const totals = makeMetrics(0, 0, 0, 0);
  for (const rule of option.effects) {
    const count = targetCount(rule, card, profiles);
    totals[rule.metric] += count * rule.base * (rule.multiplier ?? 1);
  }
  for (const key of METRIC_KEYS) totals[key] = Math.round(totals[key] * 10) / 10;
  return totals;
}

/** 의사결정 카드 선택지의 균형을 살핀다. 모든 지표가 +(또는 0)이거나 모두 -(또는 0)이면 표시한다. */
export function analyzePackBalance(pack: ContentPack): BalanceReport {
  const flags: string[] = [];
  const options: OptionBalance[] = [];
  for (const card of pack.decisionCards) {
    for (const option of card.options) {
      const weighted = weightedOptionEffects(option, card, pack.students);
      const optionFlags: string[] = [];
      const values = METRIC_KEYS.map((key) => weighted[key]);
      const positive = values.filter((value) => value > 0).length;
      const negative = values.filter((value) => value < 0).length;
      const where = `${pack.packId} · ${card.id}(${card.title}) · ${option.id}(${option.label})`;
      if (negative === 0 && positive > 0) {
        optionFlags.push(`${where}: 모든 지표가 유리하거나 그대로예요. (${values.join(", ")})`);
      } else if (positive === 0 && negative > 0) {
        optionFlags.push(`${where}: 모든 지표가 불리하거나 그대로예요. (${values.join(", ")})`);
      }
      if (positive + negative < 2) {
        optionFlags.push(`${where}: 지표 변화가 한 방향에만 치우쳐 있어요. (${values.join(", ")})`);
      }
      options.push({ cardId: card.id, cardTitle: card.title, optionId: option.id, optionLabel: option.label, weighted, flags: optionFlags });
      flags.push(...optionFlags);
    }
  }
  return { ok: flags.length === 0, optionsChecked: options.length, flags, options };
}

/** 카드별로 선택지 효과의 쏠림을 요약한다. (교사용 참고·테스트용) */
export function cardSpread(card: DecisionCard, profiles: readonly StudentProfile[]): Record<string, Metrics> {
  const result: Record<string, Metrics> = {};
  for (const option of card.options) result[option.id] = weightedOptionEffects(option, card, profiles);
  return result;
}
