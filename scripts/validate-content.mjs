#!/usr/bin/env node
// 콘텐츠 팩 검증 스크립트. Node 24의 네이티브 TypeScript 실행을 사용한다.
import { PACKS } from "../src/data/content.ts";
import { validateContentPack } from "../src/domain/validate.ts";

let failed = false;
const summary = [];
for (const pack of PACKS) {
  const result = validateContentPack(pack);
  if (!result.ok) {
    failed = true;
    console.error(`콘텐츠 검증 실패: ${pack.packId} (${pack.title}) — ${result.errors.length}개 문제`);
    for (const error of result.errors) console.error(` - ${error}`);
    continue;
  }
  const weeks = [1, 2, 3, 4].map((week) => {
    const decisions = pack.decisionCards.filter((card) => card.week === week).length;
    const events = pack.eventCards.filter((card) => card.week === week).length;
    return `${week}주차 ${decisions}+${events}`;
  });
  summary.push(`${pack.packId}(${pack.title}, ${pack.kind === "mini" ? "미니" : "기본"}): 학생 ${pack.students.length}명, 결정 ${pack.decisionCards.length}장, 사건 ${pack.eventCards.length}장 [${weeks.join(", ")}]`);
}

if (failed) process.exit(1);
console.log(`콘텐츠 검증 통과: 팩 ${PACKS.length}개`);
for (const line of summary) console.log(` - ${line}`);
