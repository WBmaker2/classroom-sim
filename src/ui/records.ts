// 지난 운영 기록 목록과 상세 모달.

import { store } from "../app/store.ts";
import { DISCLAIMER } from "../data/content.ts";
import { getDayLabel } from "../domain/content.ts";
import { METRIC_KEYS, METRIC_LABEL, formatDeltaValue } from "../domain/metrics.ts";
import type { RunSummary } from "../domain/types.ts";
import { openClassroomAggregateModal } from "./classroom-aggregate.ts";
import { openComparisonBoard } from "./comparison-board.ts";
import { formatDateKorean, metricPill, tagList } from "./components.ts";
import { h } from "./dom.ts";
import { confirmTwice, openConfirmDialog, openModal } from "./modal.ts";

async function startFromRun(run: RunSummary, beforeStart?: () => void): Promise<void> {
  const current = store.getGame();
  if (current && current.phase !== "finished") {
    const proceed = await openConfirmDialog({
      title: "진행 중인 학급이 있어요",
      message: `지금 진행 중인 ‘${current.className}’의 기록이 사라지고, 시드 ${run.seed}로 ‘${run.className}’ 학급을 새로 시작해요.`,
      confirmLabel: "새로 시작하기",
      cancelLabel: "취소",
      danger: true,
    });
    if (!proceed) return;
  }
  beforeStart?.();
  store.startFromRun(run);
  window.location.hash = "#/class";
}

async function deleteRunWithConfirm(run: RunSummary): Promise<void> {
  const confirmed = await confirmTwice({
    title: "지난 운영을 삭제할까요?",
    message: `${formatDateKorean(run.date)}에 마친 ‘${run.className}’(시드 ${run.seed}) 기록을 목록에서 지워요.`,
    confirmLabel: "삭제할게요",
    secondTitle: "정말 삭제할까요?",
    secondMessage: "삭제한 운영 기록은 되돌릴 수 없어요.",
    finalLabel: "기록 삭제",
  });
  if (confirmed) store.deleteRun(run.id);
}

function runDetail(run: RunSummary, close: () => void): HTMLElement {
  const metricsGrid = h(
    "div",
    { class: "metric-mini-grid" },
    METRIC_KEYS.map((key) => {
      const delta = run.metrics[key] - run.initialMetrics[key];
      return h(
        "div",
        { class: `metric-mini metric-${key}` },
        h("span", { class: "metric-mini-label" }, METRIC_LABEL[key]),
        h("strong", { class: "metric-mini-value" }, run.metrics[key]),
        h("span", { class: "metric-mini-delta" }, delta === 0 ? "처음과 같아요" : `처음보다 ${formatDeltaValue(delta)}`),
      );
    }),
  );

  const choicesTable =
    run.choices.length > 0
      ? h(
          "div",
          { class: "table-wrap" },
          h(
            "table",
            { class: "data-table" },
            h("caption", {}, "4주 동안의 선택 로그"),
            h(
              "thead",
              {},
              h("tr", {}, h("th", { scope: "col" }, "주차"), h("th", { scope: "col" }, "요일"), h("th", { scope: "col" }, "카드"), h("th", { scope: "col" }, "선택")),
            ),
            h(
              "tbody",
              {},
              run.choices.map((choice) =>
                h(
                  "tr",
                  {},
                  h("td", {}, `${choice.week}주차`),
                  h("td", {}, getDayLabel(choice.day)),
                  h("th", { scope: "row" }, choice.cardTitle),
                  h("td", {}, choice.optionLabel),
                ),
              ),
            ),
          ),
        )
      : h("p", { class: "muted" }, "이 기록에는 선택 로그가 함께 저장되지 않았어요.");

  return h(
    "div",
    { class: "run-detail" },
    h(
      "div",
      { class: "run-detail-meta" },
      h("span", { class: "tag tag-accent" }, `시드 ${run.seed}`),
      h("span", { class: "muted" }, `${formatDateKorean(run.date)} 완료 · 주간 반성 ${run.weeklyReflectionCount}개`),
    ),
    metricsGrid,
    tagList(run.tags),
    run.story ? h("section", { class: "run-detail-section" }, h("h3", {}, "우리 반 이야기"), h("p", { class: "story-text" }, run.story)) : null,
    h("section", { class: "run-detail-section" }, h("h3", {}, "선택 로그"), choicesTable),
    h("p", { class: "run-detail-disclaimer" }, DISCLAIMER),
    h(
      "div",
      { class: "modal-inline-actions" },
      h("button", { type: "button", class: "btn btn-secondary", onClick: () => close() }, "닫기"),
      h(
        "button",
        { type: "button", class: "btn btn-primary", onClick: () => void startFromRun(run, () => close()) },
        "같은 시드로 다시 운영",
      ),
    ),
  );
}

export function openRunDetailModal(run: RunSummary): void {
  openModal({
    title: `${run.className} · 지난 운영`,
    size: "lg",
    initialFocus: "close",
    body: (close) => runDetail(run, () => close()),
  });
}

/** 홈 화면의 지난 운영 영역. 최대 3개만 보여 준다. */
export function renderRunsSection(): HTMLElement {
  const runs = store.getRuns();
  return h(
    "section",
    { class: "runs-section wrap", "aria-labelledby": "runs-title" },
    h(
      "div",
      { class: "runs-heading" },
      h("div", {}, h("p", { class: "eyebrow" }, "이 기기에만 저장되는 기록"), h("h2", { id: "runs-title", class: "section-title" }, "지난 운영")),
      h(
        "div",
        { class: "runs-heading-actions" },
        h("p", { class: "runs-note" }, runs.length >= 2 ? "최근 3개까지 보관해요. 두 개 이상이면 나란히 비교할 수 있어요." : "최근 3개까지 보관해요."),
        runs.length >= 2
          ? h("button", { type: "button", class: "btn btn-secondary", onClick: () => openComparisonBoard() }, "학급 비교 보드")
          : null,
        h(
          "button",
          { type: "button", class: "btn btn-secondary", onClick: () => openClassroomAggregateModal() },
          "교실 비교(결과 모으기)",
        ),
      ),
    ),
    runs.length === 0
      ? h(
          "div",
          { class: "empty-state" },
          h("p", {}, "아직 마친 운영이 없어요. 4주를 마치면 여기에 최근 3개의 기록이 남아요."),
          h("p", { class: "muted" }, "같은 시드로 친구와 각자 운영해 보고 결과를 나란히 비교해 보세요."),
        )
      : h(
          "ul",
          { class: "run-list" },
          runs.map((run) =>
            h(
              "li",
              { class: "run-card" },
              h(
                "div",
                { class: "run-card-head" },
                h("div", {}, h("strong", { class: "run-name" }, run.className), h("span", { class: "run-date" }, formatDateKorean(run.date))),
                h("span", { class: "tag tag-accent" }, `시드 ${run.seed}`),
              ),
              h("div", { class: "run-pills" }, METRIC_KEYS.map((key) => metricPill(key, run.metrics[key]))),
              tagList(run.tags.slice(0, 4)),
              h(
                "div",
                { class: "run-actions" },
                h("button", { type: "button", class: "btn btn-secondary btn-sm", onClick: () => openRunDetailModal(run) }, "보기"),
                h("button", { type: "button", class: "btn btn-ghost btn-sm", onClick: () => void startFromRun(run) }, "같은 시드로 다시"),
                h(
                  "button",
                  { type: "button", class: "btn btn-ghost btn-sm btn-text-danger", "aria-label": `${run.className} 기록 삭제`, onClick: () => void deleteRunWithConfirm(run) },
                  "삭제",
                ),
              ),
            ),
          ),
        ),
  );
}
