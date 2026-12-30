// 시드 공유 링크·QR 코드용 URL 만들기와 해시 쿼리 해석.

import { DEFAULT_PACK_ID, isBuiltinPackId, packExists } from "./packs.ts";

export type ShareParams = {
  seed?: number;
  packId?: string;
  name?: string;
};

/** 홈에서 시드·팩·별칭을 미리 채우는 공유 URL을 만든다. 사용자 팩은 기기에만 있으므로 기본 팩으로 연결한다. */
export function buildSeedShareUrl(baseUrl: string, seed: number, packId: string = DEFAULT_PACK_ID, className = ""): string {
  const url = new URL(baseUrl);
  url.hash = "";
  url.search = "";
  const params = new URLSearchParams();
  params.set("seed", String(seed));
  const safePack = isBuiltinPackId(packId) ? packId : DEFAULT_PACK_ID;
  params.set("pack", safePack);
  const safeName = className.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 12);
  if (safeName) params.set("name", safeName);
  url.hash = `/home?${params.toString()}`;
  return url.toString();
}

/** `#/home?seed=4821&pack=core&name=...` 같은 해시에서 공유 값을 읽는다. 잘못된 값은 무시한다. */
export function parseShareParams(hash: string): ShareParams {
  const queryIndex = hash.indexOf("?");
  if (queryIndex === -1) return {};
  const params = new URLSearchParams(hash.slice(queryIndex + 1));
  const result: ShareParams = {};
  const seedText = params.get("seed");
  if (seedText !== null) {
    const seed = Number(seedText);
    if (Number.isInteger(seed) && seed >= 0 && seed <= 999999) result.seed = seed;
  }
  const packId = params.get("pack");
  if (packId && packExists(packId)) result.packId = packId;
  const name = params.get("name");
  if (name) {
    const cleaned = name.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 12).trim();
    if (cleaned) result.name = cleaned;
  }
  return result;
}
