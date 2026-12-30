// 결정적 난수 유틸리티. 시드 RNG는 학급 생성·사건 순서·좌석/모둠 배치에만 쓴다.

export type Rng = {
  next: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
};

/** 문자열을 32비트 부호 없는 정수로 바꾸는 FNV-1a 해시. */
export function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: 작고 결정적인 32비트 PRNG. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates 셔플. 원본 배열은 바꾸지 않는다. */
export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** 시드 문자열/숫자로부터 정수 범위·뽑기를 제공하는 RNG를 만든다. */
export function rngFromSeed(seed: string | number): Rng {
  const next = mulberry32(hashSeed(typeof seed === "number" ? `n:${seed}` : seed));
  return {
    next,
    int(min: number, max: number): number {
      if (max < min) throw new Error("int 범위가 올바르지 않습니다.");
      return min + Math.floor(next() * (max - min + 1));
    },
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new Error("빈 목록에서는 뽑을 수 없습니다.");
      return items[Math.floor(next() * items.length)];
    },
  };
}

/** Rng 인스턴스로 목록에서 하나를 고른다. */
export function pick<T>(items: readonly T[], rng: Rng): T {
  return rng.pick(items);
}
