// 기본 팩(우리 반의 첫 4주)과 앱 공통 상수.

import { createClass } from "../domain/students.ts";
import type { ContentPack, Week } from "../domain/types.ts";
import { DECISION_CARDS } from "./decision-cards.ts";
import { EVENT_CARDS } from "./event-cards.ts";

export const WEEK_THEMES: Record<Week, string> = {
  1: "우리 반의 첫 규칙",
  2: "모둠과 갈등",
  3: "행사와 예산",
  4: "마무리와 평가",
};

export const WEEK_DESCRIPTIONS: Record<Week, string> = {
  1: "자리, 약속, 발표, 아침 조회를 정하며 우리 반의 첫 질서를 만들어요.",
  2: "모둠과 역할, 작은 갈등을 지나며 함께하는 방법을 배워요.",
  3: "체험 활동과 예산, 준비 역할을 나누며 책임을 연습해요.",
  4: "과제와 피드백, 마무리 행사를 정하며 4주를 매듭지어요.",
};

export const REFLECTION_TAGS: string[] = [
  "공정을 우선함",
  "분위기를 살핌",
  "규칙을 강조함",
  "학생 의견을 들음",
  "서로를 배려함",
  "책임을 나눔",
];

export const WEEKLY_REFLECTION_QUESTIONS: Record<Week, [string, string]> = {
  1: ["이번 주 선택에서 가장 고민한 점은 무엇이었나요?", "다음 주에 바꿔 보고 싶은 것은 무엇인가요?"],
  2: ["모둠과 갈등 장면에서 누가 가장 큰 영향을 받았나요?", "다음 주에는 어떤 분위기를 만들고 싶나요?"],
  3: ["행사와 예산 결정에서 무엇을 가장 중요하게 보았나요?", "아쉬웠던 점을 다음 주에 어떻게 이어 가고 싶나요?"],
  4: ["4주 동안 우리 반이 가장 크게 달라진 점은 무엇인가요?", "다음 학급에서 다시 해 보고 싶은 선택은 무엇인가요?"],
};

export const FINAL_REFLECTION_QUESTIONS: [string, string, string] = [
  "4주 동안 가장 기억에 남는 결정과 그 이유를 적어 보세요.",
  "나의 선택이 누구에게 도움이 되었고, 누구에게는 아쉬움을 주었나요?",
  "다음에 학급을 이끈다면 어떤 점을 바꿔 보고 싶나요?",
];

export const DISCLAIMER =
  "가상 학급 시뮬레이션입니다. 실제 학생과 교사를 평가하지 않으며, 모든 학생 이름과 상황은 가상입니다. 기록은 이 기기에만 저장됩니다.";

export const PRINT_DISCLAIMER =
  "가상 학급 시뮬레이션 · 실제 학생/교사 평가 아님 · 모든 이름과 상황은 가상이며 기록은 이 기기에만 저장됩니다.";

export const CARD_CATEGORY_LABELS: Record<string, string> = {
  seating: "자리 배치",
  rules: "학급 규칙",
  grouping: "모둠",
  conflict: "갈등",
  praise: "격려",
  budget: "행사·예산",
  assessment: "평가",
  closing: "마무리",
};

/** 검증과 기본 팩으로 쓰는 학급 프로필(시드 4821). 실제 플레이에서는 시드마다 새로 생성한다. */
const validationClass = createClass(4821, "우리 반");

export const CORE_PACK: ContentPack = {
  version: 1,
  packId: "core",
  title: "우리 반의 첫 4주",
  kind: "core",
  description: "자리·규칙·모둠·갈등·행사·평가까지 4주 동안 학급의 첫 질서와 문화를 만들어 가는 기본 시나리오예요.",
  difficulty: "middle",
  weekThemes: WEEK_THEMES,
  weekDescriptions: WEEK_DESCRIPTIONS,
  students: validationClass.profiles,
  decisionCards: DECISION_CARDS,
  eventCards: EVENT_CARDS,
  weeklyReflectionQuestions: WEEKLY_REFLECTION_QUESTIONS,
  finalReflectionQuestions: FINAL_REFLECTION_QUESTIONS,
};
