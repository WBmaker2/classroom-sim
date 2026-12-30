// 교실 배치도(SVG)·모둠 범례·학생 목록·학생 카드·이번 주 안내.

import { store } from "../app/store.ts";
import { CARD_CATEGORY_LABELS } from "../data/content.ts";
import { getDecisionCardForWeek, getDayLabel } from "../domain/content.ts";
import { getPackById, getWeekDescriptionForPack, getWeekThemeForPack } from "../domain/packs.ts";
import {
  METRIC_KEYS,
  METRIC_LABEL,
  formatMetricChange,
  metricDeltas,
} from "../domain/metrics.ts";
import type { GameState, Metrics, StudentProfile, StudentState } from "../domain/types.ts";
import {
  avatar,
  metricDeltaChip,
  moodSentence,
  tagList,
  withParticle,
} from "./components.ts";
import { h, s } from "./dom.ts";
import { iconArrowRight, iconUsers } from "./icons.ts";

const GROUP_COUNT = 4;

function groupLabel(index: number): string {
  return `${index + 1}모둠`;
}

function profileName(game: GameState, studentId: string): string {
  return game.profiles.find((profile) => profile.id === studentId)?.name ?? studentId;
}

function relationSentence(game: GameState, profile: StudentProfile): string[] {
  return profile.relation.map((relation) => {
    const name = profileName(game, relation.studentId);
    return relation.kind === "close" ? `${withParticle(name, "와/과")} 가까워요` : `${withParticle(name, "와/과")} 어색해요`;
  });
}

function weekStartMetrics(game: GameState, studentId: string): Metrics | null {
  const snapshotStudent = game.weekStartSnapshot?.students.find((student) => student.id === studentId);
  return snapshotStudent ? snapshotStudent.metrics : null;
}

function buildStudentCardContent(game: GameState, profile: StudentProfile, student: StudentState): HTMLElement {
  const group = game.groups[profile.id] ?? 0;
  const start = weekStartMetrics(game, profile.id);
  const changes = start ? metricDeltas(start, student.metrics) : null;
  const changedKeys = changes ? METRIC_KEYS.filter((key) => changes[key] !== 0) : [];
  const relations = relationSentence(game, profile);

  return h(
    "div",
    { class: "student-card-body" },
    h(
      "div",
      { class: "student-card-head" },
      avatar(profile.name),
      h(
        "div",
        { class: "student-card-title" },
        h("p", { class: "eyebrow" }, `학생 카드 · ${groupLabel(group)}`),
        h("h2", { id: "student-card-title", class: "student-name" }, profile.name),
      ),
    ),
    h(
      "dl",
      { class: "student-facts" },
      h("div", { class: "student-fact" }, h("dt", {}, "관심"), h("dd", {}, tagList(profile.interests, "tag-list tag-list-tight"))),
      h("div", { class: "student-fact student-fact-note" }, h("dt", {}, "관찰 메모"), h("dd", {}, profile.note)),
      h(
        "div",
        { class: "student-fact" },
        h("dt", {}, "관계"),
        h("dd", {}, relations.length > 0 ? relations.join(" · ") : "아직 잘 모르는 사이예요"),
      ),
      h("div", { class: "student-fact" }, h("dt", {}, "요즘 모습"), h("dd", {}, moodSentence(student.mood))),
      h(
        "div",
        { class: "student-fact student-fact-wide" },
        h("dt", {}, "이번 주 변화"),
        h(
          "dd",
          {},
          start && changedKeys.length > 0
            ? h(
                "ul",
                { class: "student-change-list" },
                changedKeys.map((key) =>
                  h(
                    "li",
                    { class: `student-change metric-${key}` },
                    metricDeltaChip(key, changes![key]),
                    h("span", {}, formatMetricChange(key, start[key], student.metrics[key])),
                  ),
                ),
              )
            : h("p", { class: "muted" }, "이번 주는 아직 변화가 없어요. 선택을 마치면 학생별 변화가 여기에 쌓여요."),
        ),
      ),
    ),
  );
}

function buildClassroomBoard(
  game: GameState,
  onSelect: (studentId: string) => void,
): { svg: SVGSVGElement; overlay: HTMLElement; deskGroups: Map<string, SVGGElement>; deskHits: Map<string, HTMLButtonElement> } {
  const profilesById = new Map(game.profiles.map((profile) => [profile.id, profile]));
  const deskGroups = new Map<string, SVGGElement>();
  const deskHits = new Map<string, HTMLButtonElement>();
  // SVG는 시각 표현을 담당하고, 실제 키보드·스크린리더 조작은 그 위에 겹친 투명 버튼들이 담당한다.
  const board = s("svg", {
    class: "classroom-svg",
    viewBox: "0 0 860 470",
    "aria-hidden": "true",
    focusable: "false",
  });
  const overlay = h("div", {
    class: "desk-overlay",
    role: "group",
    "aria-label": `${game.className} 교실 배치도. 책상을 누르면 학생 카드가 열립니다.`,
  });

  board.appendChild(s("rect", { x: "0", y: "0", width: "860", height: "470", rx: "34", class: "board-floor" }));

  // 칠판
  board.appendChild(s("rect", { x: "36", y: "24", width: "788", height: "78", rx: "20", class: "board-chalkboard" }));
  board.appendChild(s("text", { x: "62", y: "61", class: "board-chalk-title" }, game.className));
  board.appendChild(s("text", { x: "62", y: "85", class: "board-chalk-sub" }, `${game.week}주차 · ${getWeekThemeForPack(getPackById(game.packId), game.week)}`));
  board.appendChild(s("text", { x: "800", y: "66", class: "board-chalk-meta", "text-anchor": "end" }, `${getDayLabel(1)}`));

  for (let col = 0; col < GROUP_COUNT; col += 1) {
    const rugX = 36 + col * 200;
    board.appendChild(s("rect", { x: rugX, y: "122", width: "184", height: "322", rx: "28", class: `board-rug group-rug-${col}` }));
    board.appendChild(s("text", { x: rugX + 18, y: "148", class: "board-group-label" }, groupLabel(col)));

    for (let row = 0; row < 2; row += 1) {
      const studentId = game.seatOrder[row * 4 + col];
      const profile = profilesById.get(studentId);
      if (!profile) continue;
      const deskX = rugX + 22;
      const deskY = row === 0 ? 164 : 300;
      const deskGroup = s(
        "g",
        { class: "desk", "data-student-id": studentId },
        s("rect", { x: deskX, y: deskY, width: "140", height: "108", rx: "20", class: "desk-body" }),
        s("rect", { x: deskX + 16, y: deskY + 14, width: "30", height: "6", rx: "3", class: `desk-group-bar group-bar-${game.groups[studentId] ?? col}` }),
        s("circle", { cx: deskX + 38, cy: deskY + 58, r: "21", class: `desk-avatar group-fill-${game.groups[studentId] ?? col}` }),
        s("text", { x: deskX + 38, y: deskY + 65, class: "desk-initial", "text-anchor": "middle" }, profile.name.slice(0, 1)),
        s("text", { x: deskX + 68, y: deskY + 54, class: "desk-name" }, profile.name),
        s("text", { x: deskX + 68, y: deskY + 75, class: "desk-meta" }, row === 0 ? "앞줄" : "뒷줄"),
        s("rect", { x: deskX + 68, y: deskY + 86, width: "52", height: "6", rx: "3", class: "desk-pencil" }),
      );
      deskGroups.set(studentId, deskGroup as SVGGElement);
      board.appendChild(deskGroup);

      const hit = h("button", {
        type: "button",
        class: `desk-hit col-${col} row-${row}`,
        "aria-pressed": "false",
        "aria-label": `${profile.name}, ${groupLabel(game.groups[studentId] ?? col)}, ${row === 0 ? "앞줄" : "뒷줄"}, 관심사 ${profile.interests.join(", ")}. 학생 카드 열기`,
        onClick: () => onSelect(studentId),
      }) as HTMLButtonElement;
      deskHits.set(studentId, hit);
      overlay.appendChild(hit);
    }
  }
  return { svg: board as SVGSVGElement, overlay, deskGroups, deskHits };
}

/** 좁은 화면에서는 같은 배치 정보를 모둠별 세로 목록으로 재배치한다. */
function buildMobileBoard(
  game: GameState,
  onSelect: (studentId: string) => void,
): { element: HTMLElement; buttons: Map<string, HTMLButtonElement> } {
  const buttons = new Map<string, HTMLButtonElement>();
  const profilesById = new Map(game.profiles.map((profile) => [profile.id, profile]));
  const groups = h(
    "div",
    { class: "mobile-board", role: "group", "aria-label": "모둠별 자리 목록. 학생을 누르면 학생 카드가 열립니다." },
    Array.from({ length: GROUP_COUNT }, (_, col) => {
      const seats = [0, 1].map((row) => {
        const studentId = game.seatOrder[row * 4 + col];
        const profile = profilesById.get(studentId);
        if (!profile) return null;
        const group = game.groups[studentId] ?? col;
        const button = h(
          "button",
          {
            type: "button",
            class: `mobile-desk group-border-${group}`,
            "aria-pressed": "false",
            "aria-label": `${profile.name}, ${groupLabel(group)}, ${row === 0 ? "앞줄" : "뒷줄"}, 관심사 ${profile.interests.join(", ")}. 학생 카드 열기`,
            onClick: () => onSelect(studentId),
          },
          avatar(profile.name),
          h(
            "span",
            { class: "mobile-desk-copy" },
            h("strong", {}, profile.name),
            h("span", {}, `${row === 0 ? "앞줄" : "뒷줄"} · ${profile.interests.join(" · ")}`),
          ),
        ) as HTMLButtonElement;
        buttons.set(studentId, button);
        return h("li", {}, button);
      });
      return h(
        "section",
        { class: `mobile-group group-card-${col}`, "aria-label": groupLabel(col) },
        h("h3", { class: "mobile-group-title" }, h("span", { class: `group-swatch group-${col}`, "aria-hidden": "true" }), groupLabel(col)),
        h("ul", { class: "mobile-group-desks", role: "list" }, seats),
      );
    }),
  );
  return { element: groups, buttons };
}

export function renderClassroom(): HTMLElement {
  const game = store.getGame();
  if (!game) throw new Error("진행 중인 학급이 없습니다.");
  const pack = getPackById(game.packId);
  const theme = getWeekThemeForPack(pack, game.week);
  const card = getDecisionCardForWeek(game.week, 0, game.packId);
  const startMetrics = game.weekStartSnapshot?.classMetrics ?? game.classMetrics;
  const metricDeltasNow = metricDeltas(startMetrics, game.classMetrics);

  const cardRegion = h(
    "section",
    { class: "student-card", "aria-labelledby": "student-card-title", "aria-live": "polite" },
    h(
      "div",
      { class: "student-card-empty" },
      h("span", { class: "student-card-empty-icon" }, iconUsers()),
      h("h2", { id: "student-card-title", class: "student-card-empty-title" }, "학생 카드를 열어 보세요"),
      h("p", {}, "배치도의 책상이나 아래 학생 목록에서 한 학생을 고르면 관심사·관찰 메모·관계·이번 주 변화를 볼 수 있어요."),
    ),
  );
  const listButtons = new Map<string, HTMLButtonElement>();
  const deskGroups = new Map<string, SVGGElement>();
  const deskHits = new Map<string, HTMLButtonElement>();
  let mobileBoardButtons = new Map<string, HTMLButtonElement>();

  const selectStudent = (studentId: string): void => {
    const profile = game.profiles.find((p) => p.id === studentId);
    const student = game.students.find((sItem) => sItem.id === studentId);
    if (!profile || !student) return;

    for (const [id, group] of deskGroups) {
      group.classList.toggle("is-selected", id === studentId);
    }
    for (const buttons of [deskHits, listButtons, mobileBoardButtons]) {
      for (const [id, button] of buttons) {
        const active = id === studentId;
        button.classList.toggle("is-selected", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      }
    }
    cardRegion.replaceChildren(buildStudentCardContent(game, profile, student));
  };

  const boardBuilt = buildClassroomBoard(game, selectStudent);
  const svgElement = boardBuilt.svg;
  const overlayElement = boardBuilt.overlay;
  for (const [id, group] of boardBuilt.deskGroups) deskGroups.set(id, group);
  for (const [id, hit] of boardBuilt.deskHits) deskHits.set(id, hit);
  const mobileBuilt = buildMobileBoard(game, selectStudent);
  mobileBoardButtons = mobileBuilt.buttons;

  const groupLegend = h(
    "ul",
    { class: "group-legend", "aria-label": "모둠 색 안내" },
    Array.from({ length: GROUP_COUNT }, (_, col) =>
      h("li", {}, h("span", { class: `group-swatch group-${col}`, "aria-hidden": "true" }), groupLabel(col)),
    ),
  );

  const studentListSection = h(
    "section",
    { class: "student-list-panel", "aria-labelledby": "student-list-title" },
    h(
      "div",
      { class: "panel-heading-row" },
      h("div", {}, h("h2", { id: "student-list-title", class: "panel-title" }, "학생 8명"), h("p", { class: "panel-hint" }, "이름을 눌러도 같은 학생 카드가 열려요.")),
    ),
    h(
      "ul",
      { class: "student-list", role: "list" },
      game.seatOrder.map((studentId) => {
        const profile = game.profiles.find((p) => p.id === studentId)!;
        const group = game.groups[studentId] ?? 0;
        const button = h(
          "button",
          {
            type: "button",
            class: "student-list-item",
            "aria-pressed": "false",
            onClick: () => selectStudent(studentId),
          },
          avatar(profile.name),
          h(
            "span",
            { class: "student-list-copy" },
            h("strong", {}, profile.name),
            h("span", { class: "student-list-meta" }, h("span", { class: `group-dot group-${group}`, "aria-hidden": "true" }), `${groupLabel(group)} · ${profile.interests.join(" · ")}`),
          ),
        ) as HTMLButtonElement;
        listButtons.set(studentId, button);
        return h("li", {}, button);
      }),
    ),
  );

  const listHeading = studentListSection.querySelector("#student-list-title") as HTMLElement | null;
  const focusList = (): void => {
    studentListSection.scrollIntoView({ behavior: game.settings.reducedMotion ? "auto" : "smooth", block: "start" });
    const firstButton = listButtons.values().next().value as HTMLButtonElement | undefined;
    (firstButton ?? listHeading)?.focus({ preventScroll: true });
  };

  const metricStrip = h(
    "section",
    { class: "metric-strip", "aria-label": "학급 지표" },
    METRIC_KEYS.map((key) => {
      const value = game.classMetrics[key];
      const delta = metricDeltasNow[key];
      return h(
        "div",
        { class: `metric-tile metric-${key}` },
        h(
          "div",
          { class: "metric-tile-head" },
          h("span", { class: "metric-tile-label" }, METRIC_LABEL[key]),
          delta !== 0
            ? metricDeltaChip(key, delta)
            : h("span", { class: "metric-tile-trend" }, "이번 주 시작"),
        ),
        h("div", { class: "metric-tile-value" }, h("strong", {}, value), h("span", {}, "/ 100")),
        h("progress", { class: "metric-progress", max: "100", value, "aria-label": `${METRIC_LABEL[key]} ${value} / 100` }),
      );
    }),
  );

  const weekStepper = h(
    "ol",
    { class: "week-stepper", "aria-label": "4주 진행 상황" },
    [1, 2, 3, 4].map((week) => {
      const state = week < game.week ? "done" : week === game.week ? "current" : "upcoming";
      return h(
        "li",
        { class: `week-step is-${state}`, "aria-current": week === game.week ? "step" : undefined },
        h("span", { class: "week-step-num" }, `${week}주차`),
        h("span", { class: "week-step-title" }, getWeekThemeForPack(pack, week as 1 | 2 | 3 | 4)),
        h("span", { class: "week-step-state" }, state === "done" ? "지나감" : state === "current" ? "이번 주" : "앞으로"),
      );
    }),
  );

  const sidePanel = h(
    "aside",
    { class: "class-side", "aria-label": "이번 주 안내" },
    h(
      "section",
      { class: "panel week-panel" },
      h("p", { class: "eyebrow" }, `${game.week}주차 · ${theme}`),
      h("h2", { class: "panel-title" }, "이번 주 이야기"),
      h("p", { class: "week-desc" }, getWeekDescriptionForPack(pack, game.week)),
      h(
        "ol",
        { class: "week-schedule" },
        h(
          "li",
          { class: "schedule-item is-today" },
          h("span", { class: "schedule-day" }, "월요일"),
          h("div", {}, h("strong", {}, "의사결정 카드"), h("span", {}, "상황을 읽고 하나를 골라요.")),
        ),
        h(
          "li",
          { class: "schedule-item" },
          h("span", { class: "schedule-day" }, "화~목요일"),
          h("div", {}, h("strong", {}, "사건 카드 2장"), h("span", {}, "선택에 따라 장면이 조금씩 달라져요.")),
        ),
        h(
          "li",
          { class: "schedule-item" },
          h("span", { class: "schedule-day" }, "금요일"),
          h("div", {}, h("strong", {}, "주간 반성"), h("span", {}, "지표 변화와 학생 반응을 돌아봐요.")),
        ),
      ),
    ),
    h(
      "section",
      { class: "panel today-card", "aria-labelledby": "today-card-title" },
      h("p", { class: "eyebrow" }, "오늘의 의사결정"),
      h("span", { class: "category-chip" }, CARD_CATEGORY_LABELS[card.category] ?? card.category),
      h("h2", { id: "today-card-title", class: "today-card-title" }, card.title),
      h("p", { class: "today-card-question" }, card.question),
      h(
        "a",
        { class: "btn btn-primary btn-lg btn-pulse btn-full", href: "#/decision" },
        h("span", {}, "오늘의 결정 보러 가기"),
        iconArrowRight(),
      ),
      h("p", { class: "today-card-note" }, "결정을 내리면 지표 변화, 학생 반응, 이유를 이어서 볼 수 있어요."),
    ),
  );

  return h(
    "main",
    { id: "main", class: "page page-class", tabindex: "-1" },
    h(
      "div",
      { class: "wrap-wide" },
      h(
        "div",
        { class: "class-topbar" },
        h(
          "div",
          {},
          h("p", { class: "eyebrow" }, `${game.week}주차 · 월요일 · ${theme}`),
          h("h1", { class: "page-title" }, `${game.className} 교실 배치도`),
          h("p", { class: "page-sub" }, "책상과 모둠을 살펴보고, 오늘의 결정을 시작해요."),
        ),
        h(
          "div",
          { class: "class-topbar-actions" },
          h("span", { class: "seed-badge" }, `시드 ${game.seed}`),
          h("button", { type: "button", class: "btn btn-secondary", onClick: focusList }, iconUsers(), h("span", {}, "학생 8명 보기")),
        ),
      ),
      weekStepper,
      metricStrip,
      h(
        "div",
        { class: "classroom-grid" },
        h(
          "div",
          { class: "classroom-main" },
          h(
            "section",
            { class: "panel classroom-board-panel", "aria-labelledby": "board-title" },
            h(
              "div",
              { class: "panel-heading-row" },
              h("div", {}, h("h2", { id: "board-title", class: "panel-title" }, "우리 반 교실"), h("p", { class: "panel-hint" }, "4개 모둠 · 8개 책상 · 책상을 누르면 학생 카드가 열려요.")),
              groupLegend,
            ),
            h("div", { class: "board-frame" }, svgElement, overlayElement, mobileBuilt.element),
          ),
          cardRegion,
          studentListSection,
        ),
        sidePanel,
      ),
    ),
  );
}

