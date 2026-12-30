// 콘텐츠 팩 모음과 공통 상수 재노출.

import { CORE_PACK } from "./core-pack.ts";
import { EXPANSION_PACKS } from "./expansion-packs.ts";
import type { ContentPack } from "../domain/types.ts";

export {
  CARD_CATEGORY_LABELS,
  DISCLAIMER,
  FINAL_REFLECTION_QUESTIONS,
  PRINT_DISCLAIMER,
  REFLECTION_TAGS,
  WEEKLY_REFLECTION_QUESTIONS,
  WEEK_DESCRIPTIONS,
  WEEK_THEMES,
} from "./core-pack.ts";

/** 기본 팩. 기존 테스트·호출부 호환을 위해 CONTENT_PACK 이름도 유지한다. */
export const CONTENT_PACK: ContentPack = CORE_PACK;
export { CORE_PACK };

export const PACKS: ContentPack[] = [CORE_PACK, ...EXPANSION_PACKS];
