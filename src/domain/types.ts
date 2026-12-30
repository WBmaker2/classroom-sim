// 도메인 타입. 모든 시뮬레이션 상태는 이 파일의 타입으로 표현되는 순수 데이터다.

export type MetricKey = "participation" | "safety" | "fairness" | "responsibility";
export type Metrics = Record<MetricKey, number>;
export type Week = 1 | 2 | 3 | 4;
export type Mood = "good" | "ok" | "uneasy" | "quiet";

export type RelationKind = "close" | "awkward";
export type Relation = { studentId: string; kind: RelationKind };

export type StudentProfile = {
  id: string;
  name: string;
  interests: [string, string];
  note: string;
  relation: Relation[];
  sensitivity: Partial<Record<MetricKey, number>>;
  initial: Metrics;
};

export type StudentState = {
  id: string;
  metrics: Metrics;
  mood: Mood;
};

export type AppSettings = {
  fontSize: "md" | "lg";
  theme: "light" | "dark";
  reducedMotion: boolean;
  contrast: "default" | "high";
  readableSpacing: boolean;
};

export type ImpactPick = { week: Week; cardId: string; studentId: string };

export type SharedResult = {
  kind: "classroom-sim-result";
  version: 1;
  id: string;
  seed: number;
  packId: string;
  className: string;
  date: string;
  metrics: Metrics;
  initialMetrics: Metrics;
  tags: string[];
  history: { week: Week; metrics: Metrics }[];
  choices: EndingChoice[];
};

export type PredictedDirection = "up" | "down" | "same";
export type PredictionMap = Partial<Record<MetricKey, PredictedDirection>>;

export type PackKind = "core" | "mini";
export type Difficulty = "elem" | "middle" | "high";

export type WeekBranch = {
  id: string;
  week: Week;
  stage: "decision" | "event" | "week";
  stageLabel: string;
  decision: {
    cardId: string;
    cardTitle: string;
    optionId: string;
    optionLabel: string;
    deltas: Metrics;
    predicted: string;
    predictedDirections: PredictionMap;
    reactions: { studentId: string; name: string; text: string }[];
  } | null;
  endMetrics: Metrics;
  deltas: Metrics;
  eventChoices: { cardId: string; title: string; optionLabel: string; deltas: Metrics }[];
};

export type PerCondition = {
  studentId?: string;
  relation?: RelationKind;
  noteIncludes?: string;
};

export type EffectRule = {
  metric: MetricKey;
  base: number;
  per?: PerCondition;
  multiplier?: number;
  appliesTo?: "all" | "selected" | "condition";
  reason: string;
};

export type StudentReaction = {
  studentId: string;
  text: string;
};

export type SeatingPlan = "random" | "friends" | "quiet";
export type GroupingPlan = "friends" | "mixed" | "student";

export type DecisionOption = {
  id: string;
  label: string;
  detail: string;
  tags: string[];
  effects: EffectRule[];
  studentReactions: StudentReaction[];
  seatingPlan?: SeatingPlan;
  groupingPlan?: GroupingPlan;
  /** 선택지 단위로 관계 보정을 켤 때 쓴다. 카드/사건의 relationSensitive와 함께 OR로 동작한다. */
  relationSensitive?: boolean;
};

export type CardCategory =
  | "seating"
  | "rules"
  | "grouping"
  | "conflict"
  | "praise"
  | "budget"
  | "assessment"
  | "closing";

export type DecisionCard = {
  id: string;
  week: Week;
  category: CardCategory;
  title: string;
  situation: string;
  question: string;
  relationSensitive?: boolean;
  options: DecisionOption[];
  reflectionPrompt?: string;
  /** `appliesTo: "selected"` 규칙이 적용될 학생들. */
  focusStudentIds?: string[];
};

export type EventVariant = {
  /** 그 주 월요일 결정 선택지의 태그 중 하나와 일치하면 이 변형을 쓴다. */
  whenTag: string;
  situation: string;
  question?: string;
  options?: DecisionOption[];
};

export type EventCard = {
  id: string;
  week: Week;
  kind: "auto" | "choice";
  category: CardCategory;
  title: string;
  situation: string;
  question?: string;
  relationSensitive?: boolean;
  options: DecisionOption[];
  variants?: EventVariant[];
};

export type Phase =
  | "decision"
  | "decisionResult"
  | "event"
  | "eventResult"
  | "weekSummary"
  | "finished";

export type DecisionResult = {
  before: Metrics;
  after: Metrics;
  deltas: Metrics;
  reactions: { studentId: string; name: string; text: string }[];
  reasons: string[];
  studentChanges: { studentId: string; name: string; deltas: Metrics; totalAbs: number }[];
  completedWeek: boolean;
};

export type ChoiceLogEntry = {
  week: Week;
  cardId: string;
  optionId: string;
  /** 1=월요일 결정, 2=화요일 사건, 4=목요일 사건, 3=수요일(확장 여지) */
  day: number;
};

export type WeekReflection = {
  week: Week;
  tags: string[];
  memo: string;
};

export type PendingDecision = {
  cardId: string;
  optionId: string;
  result: DecisionResult;
};

export type PendingEvent = {
  cardId: string;
  optionId: string;
  variantTag: string | null;
  result: DecisionResult;
};

export type GameState = {
  seed: number;
  className: string;
  packId: string;
  week: Week;
  phase: Phase;
  students: StudentState[];
  profiles: StudentProfile[];
  classMetrics: Metrics;
  initialMetrics: Metrics;
  history: { week: Week; metrics: Metrics }[];
  choiceLog: ChoiceLogEntry[];
  reflections: WeekReflection[];
  predicted: string;
  predictedDirections: PredictionMap;
  weekBranches: WeekBranch[];
  pendingCardId: string | null;
  pendingEventIds: string[];
  eventCursor: number;
  currentEventId: string | null;
  lastDecision: PendingDecision | null;
  lastEvent: PendingEvent | null;
  weekEvents: { cardId: string; optionId: string; deltas: Metrics }[];
  finalReflection: { q: string; a: string }[];
  impactPicks: ImpactPick[];
  weekStartSnapshot: GameState | null;
  /** 앞줄 4명 + 뒷줄 4명(행 우선). 각 열이 한 모둠이다. */
  seatOrder: string[];
  /** studentId → 모둠 번호(0~3). 같은 열에 앉은 두 학생이 같은 모둠 번호를 갖는다. */
  groups: Record<string, number>;
  settings: AppSettings;
  version: 1;
};

export type ContentPack = {
  version: 1;
  packId: string;
  title: string;
  /** core: 주차별 의사결정 4장(총 16장). mini: 주차별 1~4장(총 4~16장). 생략 시 core. */
  kind?: PackKind;
  description?: string;
  difficulty?: Difficulty;
  weekThemes?: Record<Week, string>;
  weekDescriptions?: Record<Week, string>;
  students: StudentProfile[];
  decisionCards: DecisionCard[];
  eventCards: EventCard[];
  weeklyReflectionQuestions: Record<Week, [string, string]>;
  finalReflectionQuestions: [string, string, string];
};

export type WeeklySummary = {
  week: Week;
  theme: string;
  description?: string;
  startMetrics: Metrics;
  endMetrics: Metrics;
  deltas: Metrics;
  biggestChange: { metric: MetricKey; delta: number; changed: boolean };
  reactions: { studentId: string; name: string; text: string }[];
  events: { cardId: string; title: string; optionLabel: string; deltas: Metrics }[];
  questions: [string, string];
  suggestedTags: string[];
  /** 결과 화면에서 학생이 고른 '가장 크게 영향을 받은 학생' (선택) */
  impactPick: EndingImpact | null;
};

export type EndingImpact = {
  week: Week;
  cardId: string;
  studentId: string;
  name: string;
  cardTitle: string;
};

export type EndingTimelineWeek = {
  week: Week;
  theme: string;
  decision: { cardId: string; cardTitle: string; optionLabel: string } | null;
  events: { cardId: string; title: string; optionLabel: string }[];
  endMetrics: Metrics;
  startMetrics: Metrics;
  deltas: Metrics;
  tags: string[];
};

export type StudentReflection = {
  studentId: string;
  name: string;
  text: string;
};

export type MetricReading = {
  metric: MetricKey;
  label: string;
  value: number;
  level: string;
  reading: string;
};

export type EndingChoice = {
  week: Week;
  day: number;
  cardId: string;
  cardTitle: string;
  optionId: string;
  optionLabel: string;
  tags: string[];
};

export type EndingReport = {
  className: string;
  seed: number;
  metrics: Metrics;
  initialMetrics: Metrics;
  history: { week: Week; metrics: Metrics }[];
  metricReadings: MetricReading[];
  story: string;
  storySentences: string[];
  topTags: string[];
  studentReflections: StudentReflection[];
  choices: EndingChoice[];
  reflections: WeekReflection[];
  finalReflection: { q: string; a: string }[];
  /** 4주 타임라인: 주제·월요일 결정·사건 선택·지표 변화·태그 */
  timeline: EndingTimelineWeek[];
  /** 결과 화면에서 고른 '가장 크게 영향을 받은 학생' 기록 */
  impactPicks: EndingImpact[];
  disclaimer: string;
};

export type RunSummary = {
  id: string;
  seed: number;
  className: string;
  packId?: string;
  /** ISO 날짜 문자열 */
  date: string;
  metrics: Metrics;
  initialMetrics: Metrics;
  tags: string[];
  cardIds: string[];
  history: { week: Week; metrics: Metrics }[];
  choices: EndingChoice[];
  story: string;
  weeklyReflectionCount: number;
  studentReflections?: StudentReflection[];
};

export type BackupFile = {
  app: "classroom-sim";
  version: 1;
  exportedAt: string;
  state: GameState | null;
  runs: RunSummary[];
  settings: AppSettings;
  packs: ContentPack[];
};
