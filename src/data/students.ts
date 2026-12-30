// 가상 학생 8명의 고정 슬롯과 중립 가상 이름 풀.
// 이름은 시드에 따라 슬롯에 무작위로 배정되며, 특정 이름이 특정 성격과 이어지지 않게 한다.

import type { MetricKey } from "../domain/types.ts";

export type StudentArchetype = {
  id: string;
  interests: [string, string];
  note: string;
  sensitivity: Partial<Record<MetricKey, number>>;
};

/** 실제 학생과 겹치지 않는 중립 가상 이름 20개. */
export const NAME_POOL: string[] = [
  "하늘",
  "미르",
  "소담",
  "여울",
  "이든",
  "나루",
  "보리",
  "가온",
  "다온",
  "라온",
  "새움",
  "누리",
  "온유",
  "한결",
  "도담",
  "슬기",
  "아린",
  "해든",
  "별하",
  "겨울",
];

/** s1~s8 슬롯. 관찰 메모는 낙인 없는 중립 표현으로만 쓴다. */
export const STUDENT_ARCHETYPES: StudentArchetype[] = [
  {
    id: "s1",
    interests: ["그림", "음악"],
    note: "발표할 때 긴장을 많이 하지만 준비하면 차분히 해내요.",
    sensitivity: { participation: 1.25, safety: 1.15 },
  },
  {
    id: "s2",
    interests: ["축구", "로봇"],
    note: "모둠에서 먼저 역할을 맡고 친구를 잘 챙겨요.",
    sensitivity: { participation: 1.2, responsibility: 1.1 },
  },
  {
    id: "s3",
    interests: ["책", "요리"],
    note: "조용하지만 1:1 대화에서 마음을 잘 나눠요.",
    sensitivity: { safety: 1.25, participation: 0.9 },
  },
  {
    id: "s4",
    interests: ["식물", "사진"],
    note: "새로운 활동에 호기심이 많고 낯선 상황에서는 천천히 적응해요.",
    sensitivity: { fairness: 1.2, participation: 1.1 },
  },
  {
    id: "s5",
    interests: ["게임", "코딩"],
    note: "집중을 잘하지만 소음이 큰 상황에서는 피로를 느껴요.",
    sensitivity: { safety: 1.3, fairness: 1.05 },
  },
  {
    id: "s6",
    interests: ["농구", "댄스"],
    note: "에너지가 많고 분위기를 밝게 만드는 편이에요.",
    sensitivity: { participation: 1.25, safety: 0.95 },
  },
  {
    id: "s7",
    interests: ["독서", "글쓰기"],
    note: "계획을 세우는 걸 좋아하고 변화에 천천히 적응해요.",
    sensitivity: { responsibility: 1.2, fairness: 1.05 },
  },
  {
    id: "s8",
    interests: ["요리", "봉사"],
    note: "힘든 순간이 오면 조용히 곁의 도움을 기다리는 편이에요.",
    sensitivity: { safety: 1.3, responsibility: 1.1 },
  },
];
