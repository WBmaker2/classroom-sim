// 가상 학급 생성. 같은 시드·같은 별칭이면 언제나 같은 학급이 시작된다.

import { NAME_POOL, STUDENT_ARCHETYPES } from "../data/students.ts";
import { buildInitialLayout } from "./layout.ts";
import { METRIC_KEYS, computeClassMetrics, makeMetrics } from "./metrics.ts";
import { rngFromSeed, shuffle } from "./rng.ts";
import { DEFAULT_CLASS_NAME, DEFAULT_SETTINGS, MAX_SEED } from "./settings.ts";
import type {
  AppSettings,
  GameState,
  MetricKey,
  Metrics,
  Mood,
  Relation,
  StudentProfile,
  StudentState,
  Week,
} from "./types.ts";

export type ClassInit = {
  className: string;
  settings: AppSettings;
  profiles: StudentProfile[];
  students: StudentState[];
  classMetrics: Metrics;
  initialMetrics: Metrics;
  seatOrder: string[];
  groups: Record<string, number>;
};

/** 별칭에서 제어문자를 지우고 앞뒤 공백을 정리해 12자로 제한한다. */
export function sanitizeClassName(raw: string): string {
  // 제어문자(U+0000~U+001F, U+007F) 제거. 줄바꿈도 여기서 공백으로 바꾼다.
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 12)
    .trim();
  return cleaned.length > 0 ? cleaned : DEFAULT_CLASS_NAME;
}

export function assertValidSeed(seed: number): void {
  if (!Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) {
    throw new Error("시드는 0~999999 사이의 정수여야 합니다.");
  }
}

/** 학생 지표 상태에서 내부 기분 상태를 정한다. UI에는 문장으로만 표현한다. */
export function deriveMood(metrics: Metrics): Mood {
  const average = (metrics.participation + metrics.safety + metrics.fairness + metrics.responsibility) / 4;
  if (metrics.safety < 42 || average < 48) return "uneasy";
  if (metrics.participation < 48) return "quiet";
  if (average >= 66) return "good";
  return "ok";
}

export function createClass(seed: number, className: string, settings: AppSettings = DEFAULT_SETTINGS): ClassInit {
  assertValidSeed(seed);
  const safeName = sanitizeClassName(className);
  const rng = rngFromSeed(`class:${seed}`);

  const names = shuffle(NAME_POOL, rng.next).slice(0, STUDENT_ARCHETYPES.length);
  const initialById: Record<string, Metrics> = {};

  const profiles: StudentProfile[] = STUDENT_ARCHETYPES.map((archetype, index) => {
    const initial = makeMetrics(
      rng.int(45, 70),
      rng.int(45, 70),
      rng.int(45, 70),
      rng.int(45, 70),
    );
    initialById[archetype.id] = initial;
    const sensitivity: Partial<Record<MetricKey, number>> = {};
    for (const key of METRIC_KEYS) {
      const value = archetype.sensitivity[key];
      if (value !== undefined) {
        // 민감도는 0.8~1.4 범위 안에서 슬롯별로 조금씩 흔들어 시드별 차이를 만든다.
        const jitter = (rng.int(0, 8) - 4) / 100; // -0.04 ~ +0.04
        const clamped = Math.max(0.8, Math.min(1.4, Math.round((value + jitter) * 100) / 100));
        sensitivity[key] = clamped;
      }
    }
    return {
      id: archetype.id,
      name: names[index],
      interests: [archetype.interests[0], archetype.interests[1]],
      note: archetype.note,
      relation: [],
      sensitivity,
      initial,
    };
  });

  // 대칭 관계 그래프: 가까운 관계 4쌍 + 어색한 관계 2쌍. 모든 학생이 1~2개의 관계를 갖는다.
  const shuffledIds = shuffle(
    profiles.map((p) => p.id),
    rng.next,
  );
  const relationMap = new Map<string, Relation[]>();
  for (const id of shuffledIds) relationMap.set(id, []);
  const addRelation = (a: string, b: string, kind: "close" | "awkward") => {
    relationMap.get(a)!.push({ studentId: b, kind });
    relationMap.get(b)!.push({ studentId: a, kind });
  };
  for (let i = 0; i < 8; i += 2) addRelation(shuffledIds[i], shuffledIds[i + 1], "close");
  addRelation(shuffledIds[0], shuffledIds[2], "awkward");
  addRelation(shuffledIds[1], shuffledIds[4], "awkward");
  for (const profile of profiles) {
    profile.relation = relationMap.get(profile.id) ?? [];
  }

  const students: StudentState[] = profiles.map((profile) => ({
    id: profile.id,
    metrics: { ...profile.initial },
    mood: deriveMood(profile.initial),
  }));

  const classMetrics = computeClassMetrics(students);
  const layout = buildInitialLayout(
    profiles.map((p) => p.id),
    rng,
  );

  return {
    className: safeName,
    settings: { ...settings },
    profiles,
    students,
    classMetrics,
    initialMetrics: { ...classMetrics },
    seatOrder: layout.seatOrder,
    groups: layout.groups,
  };
}

/** 새 학급의 초기 GameState를 만든다. */
export function createInitialState(
  seed: number,
  className: string,
  pendingCardId: string,
  settings: AppSettings = DEFAULT_SETTINGS,
  packId = "core",
): GameState {
  const init = createClass(seed, className, settings);
  return {
    seed,
    className: init.className,
    packId,
    week: 1 as Week,
    phase: "decision",
    students: init.students,
    profiles: init.profiles,
    classMetrics: init.classMetrics,
    initialMetrics: init.initialMetrics,
    history: [],
    choiceLog: [],
    reflections: [],
    predicted: "",
    predictedDirections: {},
    weekBranches: [],
    pendingCardId,
    pendingEventIds: [],
    eventCursor: 0,
    currentEventId: null,
    lastDecision: null,
    lastEvent: null,
    weekEvents: [],
    finalReflection: [],
    impactPicks: [],
    weekStartSnapshot: null,
    seatOrder: init.seatOrder,
    groups: init.groups,
    settings: init.settings,
    version: 1,
  };
}
