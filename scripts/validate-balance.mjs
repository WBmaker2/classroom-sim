#!/usr/bin/env node
// 콘텐츠 밸런스 검증: 기본 팩과 확장 팩의 의사결정 선택지가 지표상 '정답/오답'처럼 보이지 않는지 확인한다.
import { PACKS } from "../src/data/content.ts";
import { analyzePackBalance } from "../src/domain/balance.ts";

let failed = false;
let checked = 0;
for (const pack of PACKS) {
  const report = analyzePackBalance(pack);
  checked += report.optionsChecked;
  if (!report.ok) {
    failed = true;
    console.error(`밸런스 경고: ${pack.packId} (${pack.title})`);
    for (const flag of report.flags) console.error(` - ${flag}`);
  }
}

if (failed) process.exit(1);
console.log(`콘텐츠 밸런스 검증 통과: 팩 ${PACKS.length}개, 의사결정 선택지 ${checked}개에서 전 지표 유리·불리 쏠림 없음`);
