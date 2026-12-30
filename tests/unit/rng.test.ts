import { describe, expect, it } from "vitest";
import { hashSeed, mulberry32, pick, rngFromSeed, shuffle } from "../../src/domain/rng.ts";

describe("rng", () => {
  it("같은 시드는 같은 수열을 만든다", () => {
    const a = mulberry32(4821);
    const b = mulberry32(4821);
    const seqA = Array.from({ length: 12 }, () => a());
    const seqB = Array.from({ length: 12 }, () => b());
    expect(seqA).toEqual(seqB);
    expect(new Set(seqA).size).toBeGreaterThan(1);
  });

  it("다른 시드는 다른 수열을 만든다", () => {
    const a = mulberry32(4821);
    const b = mulberry32(4822);
    const seqA = Array.from({ length: 8 }, () => a());
    const seqB = Array.from({ length: 8 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });

  it("hashSeed는 문자열을 안정적인 정수로 바꾼다", () => {
    expect(hashSeed("events:4821:1")).toBe(hashSeed("events:4821:1"));
    expect(hashSeed("events:4821:1")).not.toBe(hashSeed("events:4821:2"));
    expect(Number.isInteger(hashSeed("seed:4821"))).toBe(true);
    expect(hashSeed("")).toBe(hashSeed(""));
  });

  it("rngFromSeed는 정수 범위와 pick을 결정적으로 제공한다", () => {
    const rng = rngFromSeed("class:4821");
    const values = Array.from({ length: 20 }, () => rng.int(45, 70));
    expect(values.every((v) => v >= 45 && v <= 70 && Number.isInteger(v))).toBe(true);
    const items = ["a", "b", "c", "d"];
    expect(pick(items, rngFromSeed("pick:4821"))).toBe(pick(items, rngFromSeed("pick:4821")));
  });

  it("shuffle은 원본을 바꾸지 않고 같은 순열을 반환한다", () => {
    const original = [1, 2, 3, 4, 5, 6, 7, 8];
    const copy = [...original];
    const first = shuffle(original, mulberry32(99));
    const second = shuffle(original, mulberry32(99));
    expect(original).toEqual(copy);
    expect(first).toEqual(second);
    expect([...first].sort((x, y) => x - y)).toEqual(copy);
  });
});
