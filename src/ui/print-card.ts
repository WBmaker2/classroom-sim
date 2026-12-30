// 반성 카드 인쇄 미리보기: A4 2장. 1장 지표·그래프·이야기·선택 로그, 2장 학생 소회·주간 반성·최종 성찰·면책.
// 템플릿 3종: 기본 / 잉크 절약(흑백 절약형) / 워크시트(최종 성찰 빈칸형).

import { store } from "../app/store.ts";
import { PRINT_DISCLAIMER } from "../data/content.ts";
import { getDayLabel } from "../domain/content.ts";
import { getPackById, getWeekThemeForPack } from "../domain/packs.ts";
import { buildEnding } from "../domain/reflection.ts";
import type { EndingReport, Week } from "../domain/types.ts";
import { tagList } from "./components.ts";
import { h } from "./dom.ts";
import { buildChartLegend, buildLineChart, buildWeeklyMetricsTable } from "./ending.ts";
import { iconArrowLeft, iconPrint } from "./icons.ts";

export type PrintTemplate = "standard" | "ink" | "worksheet";

export const PRINT_TEMPLATE_INFO: Record<PrintTemplate, { label: string; note: string }> = {
  standard: { label: "기본", note: "지표·그래프·이야기·선택 로그·학생 한마디·성찰을 담은 A4 2장 구성이에요." },
  ink: { label: "잉크 절약", note: "색면과 배경을 걷어내고 선과 점선으로만 인쇄해 잉크를 아껴요. 흑백 출력에 잘 맞아요." },
  worksheet: { label: "워크시트", note: "최종 성찰 답안을 빈칸으로 인쇄해 학생이 직접 쓸 수 있어요. 주간 메모 칸도 함께 비워요." },
};

function formatPrintDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

function sheetFooter(page: number, total: number): HTMLElement {
  return h(
    "footer",
    { class: "sheet-footer" },
    h("span", {}, PRINT_DISCLAIMER),
    h("span", { class: "sheet-page" }, `${page} / ${total}`),
  );
}

function answerLines(count: number): HTMLElement {
  return h(
    "div",
    { class: "print-answer-lines", role: "img", "aria-label": "아직 적지 않아 직접 쓸 수 있는 빈칸" },
    Array.from({ length: count }, () => h("span", {})),
  );
}

function buildSheetOne(ending: EndingReport, dateText: string): HTMLElement {
  const metricRow = h(
    "div",
    { class: "print-metrics" },
    ending.metricReadings.map((reading) =>
      h(
        "div",
        { class: `print-metric metric-${reading.metric}` },
        h("span", { class: "print-metric-label" }, reading.label),
        h("strong", { class: "print-metric-value" }, reading.value),
        h("span", { class: "print-metric-level" }, reading.level),
        h("p", { class: "print-metric-reading" }, reading.reading),
      ),
    ),
  );

  const logRows = ending.choices.map((choice) =>
    h(
      "tr",
      {},
      h("td", { class: "print-nowrap" }, `${choice.week}주차 ${getDayLabel(choice.day)}`),
      h("th", { scope: "row" }, choice.cardTitle),
      h("td", {}, choice.optionLabel),
    ),
  );

  return h(
    "section",
    { class: "sheet", "aria-label": "반성 카드 1쪽" },
    h(
      "header",
      { class: "sheet-head" },
      h("p", { class: "sheet-eyebrow" }, "가상 학급 시뮬레이션 · 4주 반성 카드"),
      h("h1", { class: "sheet-title" }, `${ending.className} 4주 이야기`),
      h("p", { class: "sheet-meta" }, `시드 ${ending.seed} · ${dateText} · 가상의 학생 8명 · 정답이나 단일 점수 없음`),
    ),
    metricRow,
    h(
      "div",
      { class: "sheet-chart-row" },
      h(
        "div",
        { class: "print-chart" },
        h("h2", { class: "sheet-h2" }, "주차별 지표 변화"),
        buildLineChart(ending, true),
        buildChartLegend(),
      ),
      h(
        "div",
        { class: "print-table-side" },
        h("h2", { class: "sheet-h2" }, "주차별 수치"),
        buildWeeklyMetricsTable(ending),
      ),
    ),
    h(
      "section",
      { class: "sheet-section" },
      h("h2", { class: "sheet-h2" }, "우리 반 이야기"),
      h("p", { class: "sheet-story" }, ending.story),
      tagList(ending.topTags, "tag-list sheet-tags"),
    ),
    h(
      "section",
      { class: "sheet-section" },
      h("h2", { class: "sheet-h2" }, "선택 로그"),
      h(
        "table",
        { class: "sheet-log-table" },
        h(
          "thead",
          {},
          h("tr", {}, h("th", { scope: "col" }, "주차 · 요일"), h("th", { scope: "col" }, "카드"), h("th", { scope: "col" }, "선택")),
        ),
        h("tbody", {}, logRows),
      ),
    ),
    sheetFooter(1, 2),
  );
}

function buildSheetTwo(ending: EndingReport, dateText: string, packId: string, template: PrintTemplate): HTMLElement {
  const pack = getPackById(packId);
  const worksheet = template === "worksheet";

  const studentList = h(
    "ul",
    { class: "print-students" },
    ending.studentReflections.map((reflection) =>
      h("li", {}, h("strong", {}, reflection.name), h("p", {}, reflection.text)),
    ),
  );

  const weeklyList = h(
    "ol",
    { class: "print-weekly" },
    ([1, 2, 3, 4] as Week[]).map((week) => {
      const reflection = ending.reflections.find((item) => item.week === week);
      const impact = ending.impactPicks.find((item) => item.week === week);
      return h(
        "li",
        { class: "print-weekly-item" },
        h("div", { class: "print-weekly-head" }, h("strong", {}, `${week}주차 · ${getWeekThemeForPack(pack, week)}`), tagList(reflection?.tags ?? [], "tag-list sheet-tags")),
        impact ? h("p", { class: "print-weekly-impact" }, `가장 크게 영향을 받은 학생: ${impact.name}`) : null,
        worksheet
          ? h("p", { class: `print-weekly-memo${reflection?.memo ? "" : " is-empty"}` }, reflection?.memo || " ")
          : reflection?.memo
            ? h("p", { class: "print-weekly-memo" }, reflection.memo)
            : null,
      );
    }),
  );

  const finalList = h(
    "ol",
    { class: "print-final" },
    ending.finalReflection.map((item, index) =>
      h(
        "li",
        { class: "print-final-item" },
        h("p", { class: "print-final-q" }, h("span", { class: "print-q-num" }, `${index + 1}.`), ` ${item.q}`),
        worksheet
          ? answerLines(3)
          : item.a
            ? h("p", { class: "print-final-a" }, item.a)
            : answerLines(2),
      ),
    ),
  );

  return h(
    "section",
    { class: `sheet sheet-two${worksheet ? " sheet-worksheet" : ""}`, "aria-label": "반성 카드 2쪽" },
    h(
      "header",
      { class: "sheet-head sheet-head-small" },
      h("p", { class: "sheet-eyebrow" }, worksheet ? "가상 학급 시뮬레이션 · 4주 반성 워크시트" : "가상 학급 시뮬레이션 · 4주 반성 카드"),
      h("h2", { class: "sheet-title sheet-title-small" }, `${ending.className} · 학생들의 한마디와 성찰`),
      h("p", { class: "sheet-meta" }, `시드 ${ending.seed} · ${dateText}${worksheet ? " · 최종 성찰은 직접 쓰는 빈칸으로 인쇄돼요" : ""}`),
    ),
    h("section", { class: "sheet-section" }, h("h2", { class: "sheet-h2" }, "학생들의 한마디"), studentList),
    h("section", { class: "sheet-section" }, h("h2", { class: "sheet-h2" }, "주간 반성 기록"), weeklyList),
    h("section", { class: "sheet-section" }, h("h2", { class: "sheet-h2" }, "최종 성찰"), finalList),
    sheetFooter(2, 2),
  );
}

function buildSheets(ending: EndingReport, dateText: string, packId: string, template: PrintTemplate): HTMLElement[] {
  return [buildSheetOne(ending, dateText), buildSheetTwo(ending, dateText, packId, template)];
}

export function renderPrintCard(): HTMLElement {
  const state = store.getGame();
  if (!state) throw new Error("진행 중인 학급이 없습니다.");
  const ending = buildEnding(state);
  const dateText = formatPrintDate(new Date());

  let template: PrintTemplate = "standard";
  const templateNote = h("p", { class: "print-template-note" }, PRINT_TEMPLATE_INFO.standard.note);
  const sheetsContainer = h("div", { class: "print-sheets" }, buildSheets(ending, dateText, state.packId, template));

  const root = h(
    "main",
    {
      id: "main",
      class: "page page-print",
      tabindex: "-1",
      "data-template": template,
      "data-announcement": `${ending.className} 반성 카드 인쇄 미리보기. A4 2장. 템플릿을 바꿀 수 있어요.`,
    },
  );

  const applyTemplate = (next: PrintTemplate): void => {
    template = next;
    root.dataset.template = template;
    templateNote.textContent = PRINT_TEMPLATE_INFO[template].note;
    sheetsContainer.replaceChildren(...buildSheets(ending, dateText, state.packId, template));
  };

  const templatePicker = h(
    "div",
    { class: "print-template-picker", role: "radiogroup", "aria-label": "인쇄 템플릿" },
    (Object.keys(PRINT_TEMPLATE_INFO) as PrintTemplate[]).map((key) =>
      h(
        "label",
        { class: "segment print-template-option" },
        h("input", {
          type: "radio",
          name: "print-template",
          value: key,
          checked: key === "standard",
          onChange: () => applyTemplate(key),
        }),
        h("span", {}, PRINT_TEMPLATE_INFO[key].label),
      ),
    ),
  );

  const toolbar = h(
    "div",
    { class: "print-toolbar no-print" },
    h(
      "div",
      { class: "wrap-wide print-toolbar-inner print-toolbar-with-template" },
      h("a", { href: "#/ending", class: "btn btn-ghost" }, iconArrowLeft(), h("span", {}, "결산으로 돌아가기")),
      h(
        "div",
        { class: "print-toolbar-copy" },
        h("strong", {}, "반성 카드 인쇄 미리보기"),
        h("span", {}, "A4 2장 · 버튼과 안내는 인쇄물에서 빠져요 · 템플릿 3종"),
      ),
      templatePicker,
      h("button", { type: "button", class: "btn btn-primary btn-pulse", onClick: () => window.print() }, iconPrint(), h("span", {}, "인쇄하기")),
    ),
    h("div", { class: "wrap-wide print-template-bar no-print" }, templateNote),
  );

  root.append(toolbar, sheetsContainer);
  return root;
}
