// 콘텐츠 팩 검증. 순수 함수라 테스트와 `scripts/validate-content.mjs`에서 함께 쓴다.

import { METRIC_KEYS } from "./metrics.ts";
import type { ContentPack, DecisionOption } from "./types.ts";

export type ValidationResult = { ok: boolean; errors: string[] };

const CATEGORIES = new Set([
  "seating",
  "rules",
  "grouping",
  "conflict",
  "praise",
  "budget",
  "assessment",
  "closing",
]);
const METRIC_SET = new Set<string>(METRIC_KEYS);
const SEATING_PLANS = new Set(["random", "friends", "quiet"]);
const GROUPING_PLANS = new Set(["friends", "mixed", "student"]);
const RELATION_KINDS = new Set(["close", "awkward"]);

/** 비하·차별·폭력·자해·낙인 표현. 콘텐츠와 생성 문장 검수에 함께 쓴다. */
export const FORBIDDEN_WORDS = [
  "문제아",
  "모범생",
  "왕따",
  "따돌림",
  "은따",
  "전따",
  "찐따",
  "관종",
  "열등",
  "저능",
  "멍청",
  "바보",
  "한심",
  "최악",
  "실패",
  "패배",
  "꼴찌",
  "낙제",
  "자해",
  "자살",
  "죽음",
  "죽어",
  "폭력",
  "때리",
  "욕설",
  "차별",
  "혐오",
  "장애",
  "병신",
  "새끼",
  "미친",
  "쓰레기",
  "벌점",
  "등수",
  "석차",
  "만점",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function charLength(value: string): number {
  return value.trim().length;
}

function checkText(
  errors: string[],
  where: string,
  value: unknown,
  label: string,
  min: number,
  max: number,
): string {
  if (typeof value !== "string") {
    errors.push(`${where}: ${label}이(가) 문자열이 아닙니다.`);
    return "";
  }
  const trimmed = value.trim();
  const length = charLength(value);
  if (length < min || length > max) {
    errors.push(`${where}: ${label}은(는) ${min}~${max}자여야 합니다. (현재 ${length}자)`);
  }
  for (const word of FORBIDDEN_WORDS) {
    if (trimmed.toLowerCase().includes(word.toLowerCase())) {
      errors.push(`${where}: 금칙어 '${word}'가 포함되어 있습니다.`);
    }
  }
  return trimmed;
}

function checkNumberRange(
  errors: string[],
  where: string,
  value: unknown,
  min: number,
  max: number,
  label: string,
): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors.push(`${where}: ${label}은(는) 숫자여야 합니다.`);
    return;
  }
  if (value < min || value > max) {
    errors.push(`${where}: ${label}은(는) ${min}~${max} 범위여야 합니다. (현재 ${value})`);
  }
}

function validateStudents(errors: string[], rawStudents: unknown): Set<string> {
  const ids = new Set<string>();
  if (!Array.isArray(rawStudents) || rawStudents.length !== 8) {
    errors.push(`학생은 8명이어야 합니다. (현재 ${Array.isArray(rawStudents) ? rawStudents.length : 0}명)`);
  }
  if (!Array.isArray(rawStudents)) return ids;

  const names = new Set<string>();
  const relations: { where: string; target: unknown; kind: unknown; self: string }[] = [];

  rawStudents.forEach((raw, index) => {
    const where = `학생[${index}]`;
    if (!isRecord(raw)) {
      errors.push(`${where}: 객체가 아닙니다.`);
      return;
    }
    if (typeof raw.id !== "string" || raw.id.trim() === "") {
      errors.push(`${where}: id가 비어 있습니다.`);
    } else if (ids.has(raw.id)) {
      errors.push(`${where}: 학생 id '${raw.id}'가 중복되었습니다.`);
    } else {
      ids.add(raw.id);
    }

    const name = checkText(errors, `${where}.name`, raw.name, "이름", 1, 12);
    if (name) {
      if (names.has(name)) errors.push(`${where}: 학생 이름 '${name}'이(가) 중복되었습니다.`);
      names.add(name);
    }

    if (!Array.isArray(raw.interests) || raw.interests.length !== 2) {
      errors.push(`${where}: 관심 태그는 2개여야 합니다.`);
    } else {
      raw.interests.forEach((interest, i) => {
        checkText(errors, `${where}.interests[${i}]`, interest, "관심 태그", 1, 12);
      });
    }

    checkText(errors, `${where}.note`, raw.note, "관찰 메모", 1, 70);

    if (!isRecord(raw.sensitivity)) {
      errors.push(`${where}: 민감도는 객체여야 합니다.`);
    } else {
      for (const [key, value] of Object.entries(raw.sensitivity)) {
        if (!METRIC_SET.has(key)) {
          errors.push(`${where}: 알 수 없는 지표 '${key}'가 민감도에 있습니다.`);
          continue;
        }
        if (typeof value !== "number" || value < 0.8 || value > 1.4) {
          errors.push(`${where}: 민감도 ${key}은(는) 0.8~1.4 범위여야 합니다. (현재 ${String(value)})`);
        }
      }
    }

    if (!isRecord(raw.initial)) {
      errors.push(`${where}: 초기 지표가 없습니다.`);
    } else {
      for (const key of METRIC_KEYS) {
        const value = raw.initial[key];
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) {
          errors.push(`${where}: 초기 지표 ${key}은(는) 0~100이어야 합니다. (현재 ${String(value)})`);
        }
      }
    }

    if (!Array.isArray(raw.relation) || raw.relation.length > 2) {
      errors.push(`${where}: 관계는 0~2개여야 합니다.`);
    } else {
      raw.relation.forEach((relation, i) => {
        if (!isRecord(relation)) {
          errors.push(`${where}: 관계[${i}]가 객체가 아닙니다.`);
          return;
        }
        relations.push({
          where: `${where}.relation[${i}]`,
          target: relation.studentId,
          kind: relation.kind,
          self: typeof raw.id === "string" ? raw.id : "",
        });
      });
    }
  });

  const relationMap = new Map<string, Set<string>>();
  for (const relation of relations) {
    if (typeof relation.kind !== "string" || !RELATION_KINDS.has(relation.kind)) {
      errors.push(`${relation.where}: 관계 종류는 close 또는 awkward여야 합니다.`);
    }
    if (typeof relation.target !== "string" || relation.target === relation.self) {
      errors.push(`${relation.where}: 자기 자신을 관계 대상으로 둘 수 없습니다.`);
      continue;
    }
    if (!ids.has(relation.target)) {
      errors.push(`${relation.where}: 없는 학생 '${relation.target}'을(를) 관계 대상으로 삼았습니다.`);
      continue;
    }
    const key = `${relation.self}|${relation.kind}|${relation.target}`;
    relationMap.set(key, new Set([...(relationMap.get(key) ?? []), relation.where]));
  }
  for (const relation of relations) {
    if (typeof relation.target !== "string" || typeof relation.kind !== "string") continue;
    const reverse = `${relation.target}|${relation.kind}|${relation.self}`;
    if (ids.has(relation.target) && relation.target !== relation.self && !relationMap.has(reverse)) {
      errors.push(`${relation.where}: 관계는 서로 대칭이어야 합니다. (${relation.target}의 관계가 빠짐)`);
    }
  }
  return ids;
}

function validateEffect(
  errors: string[],
  where: string,
  raw: unknown,
  studentIds: Set<string>,
  allowSelected: boolean,
  hasFocusStudents: boolean,
): void {
  if (!isRecord(raw)) {
    errors.push(`${where}: 효과 규칙이 객체가 아닙니다.`);
    return;
  }
  if (typeof raw.metric !== "string" || !METRIC_SET.has(raw.metric)) {
    errors.push(`${where}: 알 수 없는 지표 '${String(raw.metric)}'입니다.`);
  }
  if (typeof raw.base !== "number" || !Number.isInteger(raw.base) || raw.base === 0 || raw.base < -15 || raw.base > 15) {
    errors.push(`${where}: 기본 효과는 -15~15의 0이 아닌 정수여야 합니다. (현재 ${String(raw.base)})`);
  }
  if (raw.multiplier !== undefined) {
    checkNumberRange(errors, `${where}.multiplier`, raw.multiplier, 0.5, 2, "배율");
  }
  checkText(errors, `${where}.reason`, raw.reason, "이유 문장", 1, 60);

  const appliesTo = raw.appliesTo;
  if (appliesTo !== undefined && appliesTo !== "all" && appliesTo !== "selected" && appliesTo !== "condition") {
    errors.push(`${where}: appliesTo는 all, selected, condition 중 하나여야 합니다.`);
  }
  if (appliesTo === "all" && raw.per !== undefined) {
    errors.push(`${where}: appliesTo가 all이면 per 조건을 함께 쓸 수 없습니다.`);
  }
  if (appliesTo === "condition" && raw.per === undefined) {
    errors.push(`${where}: appliesTo가 condition이면 per 조건이 필요합니다.`);
  }
  if (appliesTo === "selected") {
    if (!allowSelected) errors.push(`${where}: selected 효과는 의사결정 카드에서만 쓸 수 있습니다.`);
    if (!hasFocusStudents) errors.push(`${where}: selected 효과에는 focusStudentIds가 필요합니다.`);
  }
  if (raw.per !== undefined) {
    if (!isRecord(raw.per)) {
      errors.push(`${where}: per 조건이 객체가 아닙니다.`);
    } else {
      const keys = ["studentId", "relation", "noteIncludes"].filter((key) => raw.per && (raw.per as Record<string, unknown>)[key] !== undefined);
      if (keys.length === 0) errors.push(`${where}: per 조건에 최소 하나의 기준이 필요합니다.`);
      const per = raw.per as Record<string, unknown>;
      if (per.studentId !== undefined) {
        if (typeof per.studentId !== "string" || !studentIds.has(per.studentId)) {
          errors.push(`${where}: per.studentId '${String(per.studentId)}'는 없는 학생입니다.`);
        }
      }
      if (per.relation !== undefined && (typeof per.relation !== "string" || !RELATION_KINDS.has(per.relation))) {
        errors.push(`${where}: per.relation은 close 또는 awkward여야 합니다.`);
      }
      if (per.noteIncludes !== undefined) {
        if (typeof per.noteIncludes !== "string" || per.noteIncludes.trim() === "") {
          errors.push(`${where}: per.noteIncludes가 비어 있습니다.`);
        } else if (per.noteIncludes.length > 20) {
          errors.push(`${where}: per.noteIncludes는 20자 이하여야 합니다.`);
        }
      }
    }
  }
}

function validateOptions(
  errors: string[],
  where: string,
  rawOptions: unknown,
  studentIds: Set<string>,
  minOptions: number,
  maxOptions: number,
  optionErrorLabel: string,
  allowSelected: boolean,
  focusStudentIds: string[],
): void {
  if (!Array.isArray(rawOptions) || rawOptions.length < minOptions || rawOptions.length > maxOptions) {
    errors.push(`${where}: ${optionErrorLabel}`);
    if (!Array.isArray(rawOptions)) return;
  }
  const optionIds = new Set<string>();
  rawOptions.forEach((raw, index) => {
    const at = `${where}.options[${index}]`;
    if (!isRecord(raw)) {
      errors.push(`${at}: 선택지가 객체가 아닙니다.`);
      return;
    }
    if (typeof raw.id !== "string" || raw.id.trim() === "") {
      errors.push(`${at}: 선택지 id가 비어 있습니다.`);
    } else if (optionIds.has(raw.id)) {
      errors.push(`${at}: 선택지 id '${raw.id}'가 중복되었습니다.`);
    } else {
      optionIds.add(raw.id);
    }
    checkText(errors, `${at}.label`, raw.label, "선택지 이름", 1, 30);
    checkText(errors, `${at}.detail`, raw.detail, "선택지 설명", 1, 120);

    if (!Array.isArray(raw.tags) || raw.tags.length === 0 || raw.tags.length > 4) {
      errors.push(`${at}: 태그는 1~4개여야 합니다.`);
    } else {
      raw.tags.forEach((tag, i) => checkText(errors, `${at}.tags[${i}]`, tag, "태그", 1, 10));
    }

    if (!Array.isArray(raw.effects) || raw.effects.length === 0) {
      errors.push(`${at}: 효과 규칙이 최소 1개 필요합니다.`);
    } else {
      raw.effects.forEach((effect, i) => {
        validateEffect(errors, `${at}.effects[${i}]`, effect, studentIds, allowSelected, focusStudentIds.length > 0);
      });
    }

    if (!Array.isArray(raw.studentReactions) || raw.studentReactions.length < 2 || raw.studentReactions.length > 3) {
      errors.push(`${at}: 반응은 2~3개여야 합니다.`);
    } else {
      const seen = new Set<string>();
      raw.studentReactions.forEach((reaction, i) => {
        const rt = `${at}.studentReactions[${i}]`;
        if (!isRecord(reaction)) {
          errors.push(`${rt}: 반응이 객체가 아닙니다.`);
          return;
        }
        if (typeof reaction.studentId !== "string" || !studentIds.has(reaction.studentId)) {
          errors.push(`${rt}: 없는 학생 '${String(reaction.studentId)}'의 반응입니다.`);
        } else if (seen.has(reaction.studentId)) {
          errors.push(`${rt}: 학생 '${reaction.studentId}'의 반응이 중복되었습니다.`);
        } else {
          seen.add(reaction.studentId);
        }
        checkText(errors, `${rt}.text`, reaction.text, "반응 문장", 1, 70);
      });
    }

    if (raw.relationSensitive !== undefined && typeof raw.relationSensitive !== "boolean") {
      errors.push(`${at}: relationSensitive는 불리언이어야 합니다.`);
    }

    if (raw.seatingPlan !== undefined && (typeof raw.seatingPlan !== "string" || !SEATING_PLANS.has(raw.seatingPlan))) {
      errors.push(`${at}: 알 수 없는 seatingPlan '${String(raw.seatingPlan)}'입니다.`);
    }
    if (raw.groupingPlan !== undefined && (typeof raw.groupingPlan !== "string" || !GROUPING_PLANS.has(raw.groupingPlan))) {
      errors.push(`${at}: 알 수 없는 groupingPlan '${String(raw.groupingPlan)}'입니다.`);
    }
  });
}

function collectWeekTags(cards: unknown): Map<number, Set<string>> {
  const tagsByWeek = new Map<number, Set<string>>();
  if (!Array.isArray(cards)) return tagsByWeek;
  for (const card of cards) {
    if (!isRecord(card) || typeof card.week !== "number" || !Array.isArray(card.options)) continue;
    const set = tagsByWeek.get(card.week) ?? new Set<string>();
    for (const option of card.options) {
      if (!isRecord(option) || !Array.isArray(option.tags)) continue;
      for (const tag of option.tags) if (typeof tag === "string") set.add(tag);
    }
    tagsByWeek.set(card.week, set);
  }
  return tagsByWeek;
}

function validateDecisionCards(
  errors: string[],
  rawCards: unknown,
  studentIds: Set<string>,
  allCardIds: Set<string>,
  mini: boolean,
): Map<number, Set<string>> {
  const tagsByWeek = collectWeekTags(rawCards);
  if (!mini) {
    if (!Array.isArray(rawCards) || rawCards.length !== 16) {
      errors.push(`의사결정 카드는 16장이어야 합니다. (현재 ${Array.isArray(rawCards) ? rawCards.length : 0}장)`);
    }
  } else if (!Array.isArray(rawCards) || rawCards.length < 4 || rawCards.length > 16) {
    errors.push(`미니 팩의 의사결정 카드는 4~16장이어야 합니다. (현재 ${Array.isArray(rawCards) ? rawCards.length : 0}장)`);
  }
  if (!Array.isArray(rawCards)) return tagsByWeek;
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

  rawCards.forEach((raw, index) => {
    const where = `의사결정 카드[${index}]`;
    if (!isRecord(raw)) {
      errors.push(`${where}: 객체가 아닙니다.`);
      return;
    }
    const at = `${where}(${typeof raw.id === "string" ? raw.id : "?"})`;
    if (typeof raw.id !== "string" || raw.id.trim() === "") {
      errors.push(`${at}: id가 비어 있습니다.`);
    } else if (allCardIds.has(raw.id)) {
      errors.push(`${at}: 카드 id '${raw.id}'가 중복되었습니다.`);
    } else {
      allCardIds.add(raw.id);
    }
    if (typeof raw.week !== "number" || ![1, 2, 3, 4].includes(raw.week)) {
      errors.push(`${at}: week는 1~4여야 합니다.`);
    } else {
      counts[raw.week] += 1;
    }
    if (typeof raw.category !== "string" || !CATEGORIES.has(raw.category)) {
      errors.push(`${at}: 알 수 없는 category '${String(raw.category)}'입니다.`);
    }
    checkText(errors, `${at}.title`, raw.title, "카드 제목", 1, 30);
    checkText(errors, `${at}.situation`, raw.situation, "상황 설명", 80, 220);
    checkText(errors, `${at}.question`, raw.question, "질문", 1, 60);
    if (raw.reflectionPrompt !== undefined) {
      checkText(errors, `${at}.reflectionPrompt`, raw.reflectionPrompt, "성찰 질문", 1, 80);
    }
    if (raw.relationSensitive !== undefined && typeof raw.relationSensitive !== "boolean") {
      errors.push(`${at}: relationSensitive는 불리언이어야 합니다.`);
    }
    const focus: string[] = [];
    if (raw.focusStudentIds !== undefined) {
      if (!Array.isArray(raw.focusStudentIds) || raw.focusStudentIds.length === 0) {
        errors.push(`${at}: focusStudentIds는 비어 있지 않은 배열이어야 합니다.`);
      } else {
        raw.focusStudentIds.forEach((id) => {
          if (typeof id !== "string" || !studentIds.has(id)) {
            errors.push(`${at}: focusStudentIds에 없는 학생 '${String(id)}'이(가) 있습니다.`);
          } else {
            focus.push(id);
          }
        });
      }
    }
    validateOptions(
      errors,
      at,
      raw.options,
      studentIds,
      2,
      4,
      "선택지는 2~4개여야 합니다.",
      true,
      focus,
    );
  });

  for (const week of [1, 2, 3, 4]) {
    if (mini) {
      if (counts[week] < 1 || counts[week] > 4) {
        errors.push(`${week}주차 의사결정 카드는 1~4장이어야 합니다. (현재 ${counts[week]}장)`);
      }
    } else if (counts[week] !== 4) {
      errors.push(`${week}주차 의사결정 카드는 4장이어야 합니다. (현재 ${counts[week]}장)`);
    }
  }
  return tagsByWeek;
}

function validateEventCards(
  errors: string[],
  rawCards: unknown,
  studentIds: Set<string>,
  allCardIds: Set<string>,
  decisionTagsByWeek: Map<number, Set<string>>,
): void {
  if (!Array.isArray(rawCards) || rawCards.length !== 8) {
    errors.push(`사건 카드는 8장이어야 합니다. (현재 ${Array.isArray(rawCards) ? rawCards.length : 0}장)`);
  }
  if (!Array.isArray(rawCards)) return;
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

  rawCards.forEach((raw, index) => {
    const where = `사건 카드[${index}]`;
    if (!isRecord(raw)) {
      errors.push(`${where}: 객체가 아닙니다.`);
      return;
    }
    const at = `${where}(${typeof raw.id === "string" ? raw.id : "?"})`;
    if (typeof raw.id !== "string" || raw.id.trim() === "") {
      errors.push(`${at}: id가 비어 있습니다.`);
    } else if (allCardIds.has(raw.id)) {
      errors.push(`${at}: 카드 id '${raw.id}'가 중복되었습니다.`);
    } else {
      allCardIds.add(raw.id);
    }
    let week = 0;
    if (typeof raw.week !== "number" || ![1, 2, 3, 4].includes(raw.week)) {
      errors.push(`${at}: week는 1~4여야 합니다.`);
    } else {
      week = raw.week;
      counts[raw.week] += 1;
    }
    const kind = raw.kind;
    if (kind !== "auto" && kind !== "choice") {
      errors.push(`${at}: kind는 auto 또는 choice여야 합니다.`);
    }
    if (typeof raw.category !== "string" || !CATEGORIES.has(raw.category)) {
      errors.push(`${at}: 알 수 없는 category '${String(raw.category)}'입니다.`);
    }
    checkText(errors, `${at}.title`, raw.title, "카드 제목", 1, 30);
    checkText(errors, `${at}.situation`, raw.situation, "상황 설명", 80, 220);
    if (kind === "choice") {
      checkText(errors, `${at}.question`, raw.question, "질문", 1, 60);
    } else if (raw.question !== undefined) {
      checkText(errors, `${at}.question`, raw.question, "질문", 1, 60);
    }
    if (raw.relationSensitive !== undefined && typeof raw.relationSensitive !== "boolean") {
      errors.push(`${at}: relationSensitive는 불리언이어야 합니다.`);
    }
    const isAuto = kind === "auto";
    validateOptions(
      errors,
      at,
      raw.options,
      studentIds,
      isAuto ? 1 : 2,
      isAuto ? 1 : 3,
      isAuto ? "관찰 사건은 선택지 1개여야 합니다." : "선택 사건의 선택지는 2~3개여야 합니다.",
      false,
      [],
    );
    if (raw.variants !== undefined) {
      if (!Array.isArray(raw.variants) || raw.variants.length === 0) {
        errors.push(`${at}: variants는 비어 있지 않은 배열이어야 합니다.`);
      } else {
        const seenTags = new Set<string>();
        raw.variants.forEach((variant, i) => {
          const vt = `${at}.variants[${i}]`;
          if (!isRecord(variant)) {
            errors.push(`${vt}: 변형이 객체가 아닙니다.`);
            return;
          }
          if (typeof variant.whenTag !== "string" || variant.whenTag.trim() === "") {
            errors.push(`${vt}: whenTag가 비어 있습니다.`);
          } else {
            if (seenTags.has(variant.whenTag)) errors.push(`${vt}: 변형 태그 '${variant.whenTag}'가 중복되었습니다.`);
            seenTags.add(variant.whenTag);
            const weekTags = decisionTagsByWeek.get(week) ?? new Set<string>();
            if (!weekTags.has(variant.whenTag)) {
              errors.push(`${vt}: 변형 태그 '${variant.whenTag}'가 ${week}주차 결정 선택지 태그에 없습니다.`);
            }
          }
          checkText(errors, `${vt}.situation`, variant.situation, "상황 설명", 80, 220);
          if (variant.question !== undefined) {
            checkText(errors, `${vt}.question`, variant.question, "질문", 1, 60);
          }
          if (variant.options !== undefined) {
            validateOptions(
              errors,
              vt,
              variant.options,
              studentIds,
              isAuto ? 1 : 2,
              isAuto ? 1 : 3,
              isAuto ? "관찰 사건은 선택지 1개여야 합니다." : "선택 사건의 선택지는 2~3개여야 합니다.",
              false,
              [],
            );
          }
        });
      }
    }
  });

  for (const week of [1, 2, 3, 4]) {
    if (counts[week] !== 2) {
      errors.push(`${week}주차 사건 카드는 2장이어야 합니다. (현재 ${counts[week]}장)`);
    }
  }
}

function validateReflectionQuestions(errors: string[], raw: Record<string, unknown>): void {
  const weekly = raw.weeklyReflectionQuestions;
  if (!isRecord(weekly)) {
    errors.push("주간 성찰 질문이 없습니다.");
  } else {
    for (const week of [1, 2, 3, 4]) {
      const pair = weekly[String(week)];
      if (!Array.isArray(pair) || pair.length !== 2) {
        errors.push(`${week}주차 주간 성찰 질문은 2개여야 합니다.`);
        continue;
      }
      pair.forEach((q, i) => checkText(errors, `weeklyReflectionQuestions[${week}][${i}]`, q, "성찰 질문", 5, 100));
    }
  }
  const finalQuestions = raw.finalReflectionQuestions;
  if (!Array.isArray(finalQuestions) || finalQuestions.length !== 3) {
    errors.push(`최종 성찰 질문은 3개여야 합니다. (현재 ${Array.isArray(finalQuestions) ? finalQuestions.length : 0}개)`);
  } else {
    finalQuestions.forEach((q, i) => checkText(errors, `finalReflectionQuestions[${i}]`, q, "최종 성찰 질문", 5, 120));
  }
}

/** 콘텐츠 팩 전체를 검증한다. 예외를 던지지 않고 오류 목록을 돌려준다. */
export function validateContentPack(pack: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isRecord(pack)) return { ok: false, errors: ["콘텐츠 팩은 객체여야 합니다."] };
  if (pack.version !== 1) errors.push("콘텐츠 팩 version은 1이어야 합니다.");
  checkText(errors, "packId", pack.packId, "팩 id", 1, 40);
  checkText(errors, "title", pack.title, "팩 제목", 1, 60);
  if (pack.kind !== undefined && pack.kind !== "core" && pack.kind !== "mini") {
    errors.push("팩 kind는 core 또는 mini여야 합니다.");
  }
  const mini = pack.kind === "mini";
  if (pack.description !== undefined) {
    checkText(errors, "description", pack.description, "팩 설명", 1, 160);
  }
  if (pack.difficulty !== undefined && !["elem", "middle", "high"].includes(String(pack.difficulty))) {
    errors.push("팩 difficulty는 elem, middle, high 중 하나여야 합니다.");
  }
  if (pack.weekThemes !== undefined) {
    if (!isRecord(pack.weekThemes)) {
      errors.push("weekThemes는 객체여야 합니다.");
    } else {
      for (const week of [1, 2, 3, 4]) {
        checkText(errors, `weekThemes[${week}]`, pack.weekThemes[String(week)], "주차 주제", 1, 30);
      }
    }
  }
  if (pack.weekDescriptions !== undefined) {
    if (!isRecord(pack.weekDescriptions)) {
      errors.push("weekDescriptions는 객체여야 합니다.");
    } else {
      for (const week of [1, 2, 3, 4]) {
        checkText(errors, `weekDescriptions[${week}]`, pack.weekDescriptions[String(week)], "주차 설명", 1, 120);
      }
    }
  }

  const studentIds = validateStudents(errors, pack.students);
  const allCardIds = new Set<string>();
  const tagsByWeek = validateDecisionCards(errors, pack.decisionCards, studentIds, allCardIds, mini);
  validateEventCards(errors, pack.eventCards, studentIds, allCardIds, tagsByWeek);
  validateReflectionQuestions(errors, pack);
  return { ok: errors.length === 0, errors };
}

/** `DecisionOption` 타입을 외부에서 재노출해 데이터 작성 시 타입 힌트를 얻도록 돕는다. */
export type ValidatedOption = DecisionOption;
export type ValidatedPack = ContentPack;
