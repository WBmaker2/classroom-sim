// 콘텐츠 팩 레지스트리: 기본 팩 + 확장 팩 + 사용자 팩(교사용 편집기).

import { PACKS } from "../data/content.ts";
import { validateContentPack } from "./validate.ts";
import type { ContentPack, Difficulty, Week } from "./types.ts";

export const DEFAULT_PACK_ID = "core";

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  elem: "초5~6",
  middle: "중1~3",
  high: "고1",
};

const BUILTIN_IDS = new Set(PACKS.map((pack) => pack.packId));
let customPacks: ContentPack[] = [];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isCustomPackId(value: unknown): value is string {
  return typeof value === "string" && /^custom-[a-z0-9][a-z0-9-]{2,29}$/.test(value);
}

export function isBuiltinPackId(packId: unknown): boolean {
  return typeof packId === "string" && BUILTIN_IDS.has(packId);
}

export type CustomPackValidation = { ok: boolean; errors: string[]; pack?: ContentPack };

/** 교사용 편집기에서 가져온 사용자 팩을 검증한다. 사용자 팩은 mini 종류만 허용한다. */
export function validateCustomPack(raw: unknown): CustomPackValidation {
  if (!isRecord(raw)) return { ok: false, errors: ["팩 JSON은 객체여야 합니다."] };
  const errors: string[] = [];
  if (raw.kind !== "mini") errors.push("사용자 팩은 kind가 \"mini\"여야 합니다.");
  if (!isCustomPackId(raw.packId)) {
    errors.push("packId는 custom-으로 시작하는 영문 소문자·숫자·하이픈 3~30자여야 합니다. (예: custom-my-class)");
  } else if (BUILTIN_IDS.has(raw.packId)) {
    errors.push("기본 팩 ID는 사용할 수 없습니다.");
  }
  const base = validateContentPack(raw);
  errors.push(...base.errors);
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, errors: [], pack: structuredClone(raw) as unknown as ContentPack };
}

/** 저장소에서 불러온 사용자 팩을 레지스트리에 반영한다. 잘못된 팩은 조용히 제외한다. */
export function registerCustomPacks(packs: readonly unknown[]): ContentPack[] {
  const next: ContentPack[] = [];
  const seen = new Set<string>();
  for (const raw of packs) {
    const result = validateCustomPack(raw);
    if (!result.ok || !result.pack) continue;
    if (seen.has(result.pack.packId)) continue;
    seen.add(result.pack.packId);
    next.push(result.pack);
  }
  customPacks = next.slice(0, 12);
  return getCustomPacks();
}

export function getCustomPacks(): ContentPack[] {
  return customPacks;
}

export function getBuiltInPacks(): ContentPack[] {
  return PACKS;
}

export function getAllPacks(): ContentPack[] {
  return [...PACKS, ...customPacks];
}

export function packExists(packId: unknown): boolean {
  return typeof packId === "string" && getAllPacks().some((pack) => pack.packId === packId);
}

/** 없는 팩 ID는 기본 팩으로 안전하게 되돌린다. */
export function getPackById(packId: unknown): ContentPack {
  return getAllPacks().find((pack) => pack.packId === packId) ?? PACKS[0];
}

export function getWeekThemeForPack(pack: ContentPack, week: Week): string {
  return pack.weekThemes?.[week] ?? `${week}주차 이야기`;
}

export function getWeekDescriptionForPack(pack: ContentPack, week: Week): string {
  return pack.weekDescriptions?.[week] ?? pack.description ?? "이번 주의 이야기를 살펴보고 결정을 내려 보세요.";
}

export function packDifficultyLabel(pack: ContentPack): string {
  return pack.difficulty ? DIFFICULTY_LABELS[pack.difficulty] : "공통";
}

export function packKindLabel(pack: ContentPack): string {
  return pack.kind === "mini" ? "미니 4주" : "기본 4주";
}

export function isCustomPack(pack: ContentPack): boolean {
  return isCustomPackId(pack.packId);
}
