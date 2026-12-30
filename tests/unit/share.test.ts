import { describe, expect, it } from "vitest";
import { buildSeedShareUrl, parseShareParams } from "../../src/domain/share.ts";

describe("시드 공유 링크·QR 파라미터", () => {
  it("시드·팩·별칭을 해시 쿼리로 담은 공유 URL을 만든다", () => {
    const url = buildSeedShareUrl("https://example.test/classroom-sim/index.html?v=3#/home", 4821, "pack-exam", "시험 반");
    expect(url.startsWith("https://example.test/classroom-sim/index.html#/home?")).toBe(true);
    expect(url).not.toContain("?v=3");
    const hash = new URL(url).hash;
    expect(parseShareParams(hash)).toEqual({ seed: 4821, packId: "pack-exam", name: "시험 반" });
  });

  it("사용자 팩 ID는 기본 팩으로 연결하고 별칭의 제어문자는 정리한다", () => {
    const url = buildSeedShareUrl("https://example.test/app/", 0, "custom-my-pack", "  우리\u0000 반  ");
    const params = parseShareParams(new URL(url).hash);
    expect(params.seed).toBe(0);
    expect(params.packId).toBe("core");
    expect(params.name).toBe("우리 반");
    expect(url).toContain("#/home?");
  });

  it("해시에 쿼리가 없거나 값이 잘못되면 무시한다", () => {
    expect(parseShareParams("#/home")).toEqual({});
    expect(parseShareParams("#/home?seed=-1&pack=nope&name=")).toEqual({});
    expect(parseShareParams("#/home?seed=1.5")).toEqual({});
    expect(parseShareParams("#/home?seed=abc")).toEqual({});
    expect(parseShareParams("#/home?seed=1000000")).toEqual({});
    expect(parseShareParams("#/home?seed=10&pack=core")).toEqual({ seed: 10, packId: "core" });
  });

  it("별칭은 12자로 제한한다", () => {
    const url = buildSeedShareUrl("https://example.test/", 5, "core", "가나다라마바사아자차카타파하");
    const parsed = parseShareParams(new URL(url).hash);
    expect(parsed.name?.length).toBe(12);
  });
});
