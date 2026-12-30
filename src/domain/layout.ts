// 교실 배치: 2행 × 4열, 각 열이 한 모둠(2명).
// seatOrder = [앞줄 0열, 1열, 2열, 3열, 뒷줄 0열, 1열, 2열, 3열]

import type { SeatingPlan, GroupingPlan, StudentProfile } from "./types.ts";
import type { Rng } from "./rng.ts";
import { shuffle } from "./rng.ts";

export type LayoutState = {
  seatOrder: string[];
  groups: Record<string, number>;
};

export type LayoutPlan =
  | { kind: "seating"; plan: SeatingPlan }
  | { kind: "grouping"; plan: GroupingPlan };

type Pair = [string, string];

const QUIET_MARKERS = ["조용", "긴장", "소음"];

function relationKindBetween(profiles: readonly StudentProfile[], a: string, b: string): "close" | "awkward" | null {
  const profile = profiles.find((p) => p.id === a);
  const relation = profile?.relation.find((r) => r.studentId === b);
  return relation ? relation.kind : null;
}

function columnsToLayout(columns: Pair[], rng: Rng, n = 4): LayoutState {
  const seatOrder: string[] = new Array(n * 2).fill("");
  const groups: Record<string, number> = {};
  columns.forEach((pair, col) => {
    const [first, second] = rng.next() < 0.5 ? [pair[1], pair[0]] : pair;
    seatOrder[col] = first;
    seatOrder[col + n] = second;
    groups[first] = col;
    groups[second] = col;
  });
  return { seatOrder, groups };
}

function chunkPairs(ids: string[]): Pair[] {
  const pairs: Pair[] = [];
  for (let i = 0; i < ids.length; i += 2) {
    pairs.push([ids[i], ids[i + 1]]);
  }
  return pairs;
}

function randomPairs(ids: readonly string[], rng: Rng): Pair[] {
  return chunkPairs(shuffle(ids, rng.next));
}

/** 가까운 관계끼리 짝을 짓고, 남은 학생은 무작위로 채운다. */
function friendPairs(profiles: readonly StudentProfile[], rng: Rng): Pair[] {
  const used = new Set<string>();
  const pairs: Pair[] = [];
  const ordered = shuffle(profiles.map((p) => p.id), rng.next);
  for (const id of ordered) {
    if (used.has(id)) continue;
    const profile = profiles.find((p) => p.id === id)!;
    const close = profile.relation.find((r) => r.kind === "close" && !used.has(r.studentId));
    if (close) {
      used.add(id);
      used.add(close.studentId);
      pairs.push([id, close.studentId]);
    }
  }
  const leftovers = ordered.filter((id) => !used.has(id));
  pairs.push(...chunkPairs(leftovers));
  return pairs;
}

/** 조용함·긴장·소음 민감 학생을 서로 다른 열에 먼저 배치하고, 어색한 관계는 같은 열을 피한다. */
function quietPairs(profiles: readonly StudentProfile[], rng: Rng): Pair[] {
  const ids = profiles.map((p) => p.id);
  const priority = profiles
    .filter((p) => QUIET_MARKERS.some((marker) => p.note.includes(marker)))
    .map((p) => p.id)
    .slice(0, 4);
  const prioritySet = new Set(priority);
  const others = shuffle(ids.filter((id) => !prioritySet.has(id)), rng.next);
  const columnOrder = shuffle([0, 1, 2, 3], rng.next);
  const columns: (Pair | null)[] = [null, null, null, null];
  const usedOthers = new Set<string>();

  priority.forEach((id, index) => {
    const col = columnOrder[index];
    // 어색한 관계가 아닌 짝을 우선 고른다.
    let partnerIndex = others.findIndex((other) => !usedOthers.has(other) && relationKindBetween(profiles, id, other) !== "awkward");
    if (partnerIndex === -1) partnerIndex = others.findIndex((other) => !usedOthers.has(other));
    const partner = others[partnerIndex];
    if (partner !== undefined) {
      usedOthers.add(partner);
      columns[col] = [id, partner];
    }
  });

  const leftoverIds = shuffle(others.filter((id) => !usedOthers.has(id)), rng.next);
  let cursor = 0;
  for (let col = 0; col < 4; col += 1) {
    if (columns[col] === null) {
      const pair: Pair = [leftoverIds[cursor], leftoverIds[cursor + 1]];
      cursor += 2;
      columns[col] = pair;
    }
  }
  return columns as Pair[];
}

/** 가까운 관계·어색한 관계가 같은 열에 오지 않도록 탐욕적으로 섞는다. */
function mixedPairs(profiles: readonly StudentProfile[], rng: Rng): Pair[] {
  const ordered = shuffle(profiles.map((p) => p.id), rng.next);
  const columns: string[][] = [[], [], [], []];
  for (const id of ordered) {
    const candidates = [0, 1, 2, 3].filter((col) => columns[col].length < 2);
    let bestCol = candidates[0];
    let bestScore = Number.POSITIVE_INFINITY;
    for (const col of candidates) {
      let conflicts = 0;
      for (const member of columns[col]) {
        if (relationKindBetween(profiles, id, member) !== null) conflicts += 1;
      }
      const score = conflicts * 10 + rng.next();
      if (score < bestScore) {
        bestScore = score;
        bestCol = col;
      }
    }
    columns[bestCol].push(id);
    if (columns[bestCol].length === 2) {
      // 2명이 찬 열은 더 이상 후보가 아니다.
    }
  }
  return columns.map((col) => [col[0], col[1]] as Pair);
}

/** 학급 생성 시 기본 무작위 배치. */
export function buildInitialLayout(ids: readonly string[], rng: Rng): LayoutState {
  const pairs = randomPairs(ids, rng);
  return columnsToLayout(pairs, rng);
}

/** 선택지의 seatingPlan/groupingPlan에 따라 새 좌석·모둠을 만든다. */
export function buildLayout(profiles: readonly StudentProfile[], layoutPlan: LayoutPlan, rng: Rng): LayoutState {
  const ids = profiles.map((p) => p.id);
  let pairs: Pair[];
  if (layoutPlan.kind === "seating") {
    switch (layoutPlan.plan) {
      case "friends":
        pairs = friendPairs(profiles, rng);
        break;
      case "quiet":
        pairs = quietPairs(profiles, rng);
        break;
      case "random":
      default:
        pairs = randomPairs(ids, rng);
        break;
    }
  } else {
    switch (layoutPlan.plan) {
      case "friends":
        pairs = friendPairs(profiles, rng);
        break;
      case "mixed":
        pairs = mixedPairs(profiles, rng);
        break;
      case "student":
      default:
        pairs = randomPairs(ids, rng);
        break;
    }
  }
  return columnsToLayout(pairs, rng);
}

export function areSameGroup(groups: Record<string, number>, a: string, b: string): boolean {
  return groups[a] !== undefined && groups[a] === groups[b];
}
