#!/usr/bin/env node
// 콘텐츠 팩 검증 스크립트. Node 24의 네이티브 TypeScript 실행을 사용한다.
import { CONTENT_PACK } from "../src/data/content.ts";
import { validateContentPack } from "../src/domain/validate.ts";

const result = validateContentPack(CONTENT_PACK);

if (!result.ok) {
  console.error(`콘텐츠 검증 실패: ${result.errors.length}개 문제`);
  for (const error of result.errors) console.error(` - ${error}`);
  process.exit(1);
}

const weeks = [1, 2, 3, 4].map((week) => {
  const decisions = CONTENT_PACK.decisionCards.filter((card) => card.week === week).length;
  const events = CONTENT_PACK.eventCards.filter((card) => card.week === week).length;
  return `${week}주차 ${decisions}+${events}`;
});
console.log(
  `콘텐츠 검증 통과: 학생 ${CONTENT_PACK.students.length}명, 의사결정 ${CONTENT_PACK.decisionCards.length}장, 사건 ${CONTENT_PACK.eventCards.length}장 (${weeks.join(", ")})`,
);
