// 학급 비교 보드: 저장된 운영 2~3개를 골라 지표·선택 차이·이야기·학생 한마디를 나란히 본다.
// 순위·승자·점수 합계는 표시하지 않는다.

import { store } from "../app/store.ts";
import { getDayLabel } from "../domain/content.ts";
import { METRIC_KEYS, METRIC_LABEL, formatDeltaValue } from "../domain/metrics.ts";
import { getPackById, packDifficultyLabel } from "../domain/packs.ts";
import type { RunSummary } from "../domain/types.ts";
import { formatDateKorean, tagList } from "./components.ts";
import { h } from "./dom.ts";
import { iconInfo } from "./icons.ts";
import { openModal } from "./modal.ts";

type ChoiceRow = {
  key: string;
  week: number;
  day: number;
  cardTitle: string;
  cells: { run: RunSummary; optionId: string | null; optionLabel: string; tags: string[] }[];
  differs: boolean;
};

function buildChoiceRows(runs: readonly RunSummary[]): ChoiceRow[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const run of runs) {
    for (const choice of run.choices) {
      const key = `${choice.week}-${choice.day}-${choice.cardId}`;
      if (!seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    }
  }
  return keys
    .map((key) => {
      const [weekText, dayText, cardId] = key.split("-");
      const week = Number(weekText);
      const day = Number(dayText);
      const cells = runs.map((run) => {
        const choice = run.choices.find((item) => `${item.week}-${item.day}-${item.cardId}` === key);
        return {
          run,
          optionId: choice?.optionId ?? null,
          optionLabel: choice?.optionLabel ?? "기록 없음",
          tags: choice?.tags ?? [],
        };
      });
      const present = cells.filter((cell) => cell.optionId !== null);
      const distinct = new Set(present.map((cell) => cell.optionId));
      const firstTitle = runs.map((run) => run.choices.find((item) => `${item.week}-${item.day}-${item.cardId}` === key)?.cardTitle).find(Boolean) ?? cardId;
      return { key, week, day, cardTitle: firstTitle, cells, differs: distinct.size > 1 };
    })
    .sort((a, b) => a.week - b.week || a.day - b.day || a.cardTitle.localeCompare(b.cardTitle, "ko"));
}

function runHeader(run: RunSummary, index: number): HTMLElement {
  const pack = getPackById(run.packId);
  return h(
    "div",
    { class: "compare-run-head" },
    h(
      "div",
      { class: "compare-run-title" },
      h("strong", {}, `${run.className} · 운영 ${index + 1}`),
      h(
        "span",
        { class: "compare-run-meta" },
        h("span", { class: "tag tag-accent" }, `시드 ${run.seed}`),
        h("span", {}, `${formatDateKorean(run.date)} · ${pack.title} · ${packDifficultyLabel(pack)}`),
      ),
    ),
  );
}

function buildBoard(runs: readonly RunSummary[], selectedIds: Set<string>, onToggle: (id: string) => void, hint: HTMLElement): HTMLElement {
  const selected = runs.filter((run) => selectedIds.has(run.id));
  const sameSeed = selected.length > 1 && selected.every((run) => run.seed === selected[0].seed);
  const choiceRows = buildChoiceRows(selected);
  const differences = choiceRows.filter((row) => row.differs).length;

  const toggles = h(
    "div",
    { class: "compare-picker", role: "group", "aria-label": "비교할 운영 선택" },
    runs.map((run, index) => {
      const input = h("input", {
        type: "checkbox",
        name: "compare-run",
        value: run.id,
        checked: selectedIds.has(run.id),
        onChange: () => onToggle(run.id),
      }) as HTMLInputElement;
      return h(
        "label",
        { class: "compare-check" },
        input,
        h("span", {}, `운영 ${index + 1} · ${run.className} · ${formatDateKorean(run.date)} · 시드 ${run.seed}`),
      );
    }),
  );

  const metricsTable = h(
    "div",
    { class: "table-wrap" },
    h(
      "table",
      { class: "data-table compare-table compare-metrics-table" },
      h("caption", {}, "최종 지표와 처음 대비 변화"),
      h(
        "thead",
        {},
        h(
          "tr",
          {},
          h("th", { scope: "col" }, "지표"),
          selected.map((run, index) => h("th", { scope: "col" }, h("span", { class: "compare-col-name" }, `${run.className} · 운영 ${index + 1}`), h("span", { class: "compare-col-sub" }, `시드 ${run.seed}`))),
        ),
      ),
      h(
        "tbody",
        {},
        METRIC_KEYS.map((key) => {
          const values = selected.map((run) => run.metrics[key]);
          const spread = Math.max(...values) - Math.min(...values);
          return h(
            "tr",
            {},
            h("th", { scope: "row" }, h("span", { class: `metric-dot metric-${key}`, "aria-hidden": "true" }), METRIC_LABEL[key]),
            selected.map((run) => {
              const delta = run.metrics[key] - run.initialMetrics[key];
              return h(
                "td",
                {},
                h("strong", { class: "compare-value" }, run.metrics[key]),
                h("span", { class: `compare-delta delta-${delta > 0 ? "up" : delta < 0 ? "down" : "same"}` }, delta === 0 ? "처음과 같음" : `처음보다 ${formatDeltaValue(delta)}`),
                h("span", { class: "compare-spread sr-only" }, spread > 0 ? `운영 간 차이 ${spread}` : "차이 없음"),
              );
            }),
          );
        }),
      ),
    ),
  );

  const weeklyDetails = h(
    "details",
    { class: "compare-details" },
    h("summary", {}, "주차별 지표 변화 보기"),
    h(
      "div",
      { class: "table-wrap" },
      h(
        "table",
        { class: "data-table compare-table" },
        h("caption", {}, "주차별 지표"),
        h(
          "thead",
          {},
          h("tr", {}, h("th", { scope: "col" }, "운영"), h("th", { scope: "col" }, "주차"), METRIC_KEYS.map((key) => h("th", { scope: "col" }, METRIC_LABEL[key]))),
        ),
        h(
          "tbody",
          {},
          selected.flatMap((run) => {
            const weeks = run.history.length > 0 ? run.history : [1, 2, 3, 4].map((week) => ({ week: week as 1 | 2 | 3 | 4, metrics: null }));
            return weeks.map((item) =>
              h(
                "tr",
                {},
                h("th", { scope: "row" }, run.className),
                h("td", {}, `${item.week}주차`),
                METRIC_KEYS.map((key) => h("td", {}, item.metrics ? item.metrics[key] : "—")),
              ),
            );
          }),
        ),
      ),
    ),
  );

  const choiceSection = h(
    "section",
    { class: "compare-section", "aria-labelledby": "compare-choices-title" },
    h(
      "div",
      { class: "compare-section-head" },
      h("h3", { id: "compare-choices-title" }, "선택 로그 차이"),
      h("p", { class: "compare-section-note" }, choiceRows.length > 0 ? `선택이 갈린 카드 ${differences}개를 강조했어요.` : "선택 로그가 저장된 운영이 없어요."),
    ),
    choiceRows.length > 0
      ? h(
          "div",
          { class: "table-wrap" },
          h(
            "table",
            { class: "data-table compare-table compare-choice-table" },
            h("caption", {}, "주차·요일별 선택 비교 (선택이 다른 줄은 강조 표시)"),
            h(
              "thead",
              {},
              h(
                "tr",
                {},
                h("th", { scope: "col" }, "주차 · 요일"),
                h("th", { scope: "col" }, "카드"),
                selected.map((run, index) => h("th", { scope: "col" }, `${run.className} · 운영 ${index + 1}`)),
              ),
            ),
            h(
              "tbody",
              {},
              choiceRows.map((row) =>
                h(
                  "tr",
                  { class: row.differs ? "is-different" : "" },
                  h(
                    "th",
                    { scope: "row" },
                    `${row.week}주차 ${getDayLabel(row.day)}`,
                    row.differs ? h("span", { class: "diff-badge" }, "선택 다름") : null,
                  ),
                  h("td", {}, row.cardTitle),
                  row.cells.map((cell) =>
                    h(
                      "td",
                      {},
                      h("span", { class: `compare-choice-label${cell.optionId === null ? " is-missing" : ""}` }, cell.optionLabel),
                    ),
                  ),
                ),
              ),
            ),
          ),
        )
      : h("p", { class: "muted" }, "선택 로그가 있는 운영을 비교하면 어떤 카드에서 선택이 갈렸는지 보여 줘요."),
  );

  const storySection = h(
    "section",
    { class: "compare-section", "aria-labelledby": "compare-story-title" },
    h(
      "div",
      { class: "compare-section-head" },
      h("h3", { id: "compare-story-title" }, "우리 반 이야기와 태그"),
      h("p", { class: "compare-section-note" }, "같은 학급이라도 남긴 선택에 따라 이야기의 결이 달라져요."),
    ),
    h(
      "div",
      { class: "compare-grid", "data-count": String(selected.length) },
      selected.map((run, index) =>
        h(
          "article",
          { class: "compare-story-card" },
          runHeader(run, index),
          tagList(run.tags, "tag-list compare-tags"),
          h("p", { class: "compare-story-text" }, run.story || "이 운영에는 이야기 기록이 저장되지 않았어요."),
        ),
      ),
    ),
  );

  const studentsSection = h(
    "section",
    { class: "compare-section", "aria-labelledby": "compare-students-title" },
    h(
      "div",
      { class: "compare-section-head" },
      h("h3", { id: "compare-students-title" }, "학생들의 한마디"),
      h("p", { class: "compare-section-note" }, "운영마다 학생들이 남긴 소회를 펼쳐 볼 수 있어요."),
    ),
    h(
      "div",
      { class: "compare-grid", "data-count": String(selected.length) },
      selected.map((run, index) => {
        const reflections = run.studentReflections ?? [];
        return h(
          "article",
          { class: "compare-students-card" },
          runHeader(run, index),
          reflections.length > 0
            ? h(
                "ul",
                { class: "compare-quote-list" },
                reflections.map((reflection) => h("li", {}, h("strong", {}, reflection.name), h("span", {}, `“${reflection.text}”`))),
              )
            : h("p", { class: "muted" }, "학생 한마디가 저장되지 않은 기록이에요."),
        );
      }),
    ),
  );

  return h(
    "div",
    { class: "comparison-board" },
    h(
      "p",
      { class: "compare-lead" },
      iconInfo(),
      h("span", {}, "점수 순위가 아니라 선택의 차이를 살펴보는 화면이에요. 비교할 운영을 2~3개 골라 보세요."),
    ),
    toggles,
    hint,
    h(
      "div",
      { class: `compare-seed-note${sameSeed ? " is-same" : ""}` },
      selected.length >= 2
        ? sameSeed
          ? `같은 시드(${selected[0].seed})예요. 학생 구성은 같고, 선택에 따라 결과가 어떻게 달라졌는지 살펴보세요.`
          : "서로 다른 시드예요. 학생 이름·관계·사건 순서도 함께 달라요."
        : "두 개 이상의 운영을 골라 주세요.",
    ),
    metricsTable,
    weeklyDetails,
    choiceSection,
    storySection,
    studentsSection,
  );
}

export function openComparisonBoard(): void {
  const runs = store.getRuns();
  if (runs.length < 2) return;
  const selectedIds = new Set(runs.map((run) => run.id));
  const hint = h("p", { class: "compare-hint", role: "status" });

  openModal({
    title: "학급 비교 보드",
    size: "xl",
    initialFocus: "close",
    body: () => {
      const container = h("div", { class: "compare-body" });
      const rerender = () => {
        container.replaceChildren(
          buildBoard(
            runs,
            selectedIds,
            (id) => {
              if (selectedIds.has(id) && selectedIds.size <= 2) {
                hint.textContent = "비교하려면 두 개 이상의 운영을 골라야 해요.";
                const checkbox = container.querySelector<HTMLInputElement>(`input[name="compare-run"][value="${id}"]`);
                if (checkbox) checkbox.checked = true;
                return;
              }
              hint.textContent = "";
              if (selectedIds.has(id)) selectedIds.delete(id);
              else selectedIds.add(id);
              rerender();
            },
            hint,
          ),
        );
      };
      rerender();
      return container;
    },
    actions: [{ label: "닫기", variant: "secondary", onClick: () => undefined }],
  });
}
