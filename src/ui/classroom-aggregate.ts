// 오프라인 교실 비교(결과 모으기): 학생 결과 JSON·QR 이미지·QR 문자열을 불러와
// 서버 없이 교사 기기에서 반 전체 경향을 집계한다. 불러온 결과는 이 모달을 닫으면 사라진다.

import { getDayLabel } from "../domain/content.ts";
import { METRIC_KEYS, METRIC_LABEL } from "../domain/metrics.ts";
import { getPackById } from "../domain/packs.ts";
import {
  aggregateClassroomResults,
  decodeResultToken,
  mergeSharedResults,
  validateSharedResult,
  type ClassroomAggregate,
} from "../domain/result-share.ts";
import type { SharedResult, Week } from "../domain/types.ts";
import { formatDateKorean } from "./components.ts";
import { h } from "./dom.ts";
import { openModal } from "./modal.ts";

const MAX_JSON_BYTES = 1_500_000;
const MAX_IMAGE_BYTES = 8_000_000;

async function decodeQrImage(file: File): Promise<string | null> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("파일을 읽지 못했습니다."));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("이미지를 열지 못했습니다."));
  });
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  if (!naturalWidth || !naturalHeight) return null;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  const module = await import("jsqr");
  const jsQR =
    (module as unknown as { default?: (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null }).default ??
    (module as unknown as (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null);
  const naturalMax = Math.max(naturalWidth, naturalHeight);
  // jsQR는 이미지 크기에 따라 QR 격자를 놓치는 경우가 있어, 몇 가지 크기로 다시 그려 본다.
  const candidateSides = [...new Set([Math.min(naturalMax, 1200), 1600, 1000, 840, 720, 630, 540, 440, 360, 280, 200])].filter(
    (side) => side >= 120 && side <= 2000,
  );
  for (const side of candidateSides) {
    const scale = side / naturalMax;
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    canvas.width = width;
    canvas.height = height;
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const imageData = context.getImageData(0, 0, width, height);
    const decoded = jsQR(imageData.data, imageData.width, imageData.height);
    if (decoded?.data) return decoded.data;
  }
  return null;
}

function metricValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function buildAggregateView(aggregate: ClassroomAggregate): HTMLElement {
  if (aggregate.count === 0) {
    return h(
      "div",
      { class: "empty-state aggregate-empty" },
      h("p", {}, "불러온 결과가 아직 없어요."),
      h("p", { class: "muted" }, "학생이 내려받은 결과 JSON 파일이나 QR 이미지, QR 문자열을 위에서 불러와 주세요."),
    );
  }

  const metricCards = h(
    "div",
    { class: "aggregate-metrics", "aria-label": "지표별 평균과 범위" },
    aggregate.metrics.map((item) =>
      h(
        "article",
        { class: `aggregate-metric metric-${item.metric}` },
        h("span", { class: "aggregate-metric-label" }, METRIC_LABEL[item.metric]),
        h("strong", { class: "aggregate-metric-avg" }, metricValue(item.average)),
        h("span", { class: "aggregate-metric-range" }, `평균 · 범위 ${metricValue(item.min)}~${metricValue(item.max)}`),
      ),
    ),
  );

  const weeklyTable = h(
    "div",
    { class: "table-wrap" },
    h(
      "table",
      { class: "data-table aggregate-weekly-table" },
      h("caption", {}, "주차별 지표 평균"),
      h(
        "thead",
        {},
        h("tr", {}, h("th", { scope: "col" }, "주차"), METRIC_KEYS.map((key) => h("th", { scope: "col" }, METRIC_LABEL[key]))),
      ),
      h(
        "tbody",
        {},
        aggregate.weekly.map((row) =>
          h(
            "tr",
            {},
            h("th", { scope: "row" }, `${row.week}주차`),
            METRIC_KEYS.map((key) =>
              h("td", {}, row.metrics ? metricValue(row.metrics[key]) : "—"),
            ),
          ),
        ),
      ),
    ),
  );

  const splitSummary = h(
    "div",
    { class: "aggregate-split-summary" },
    h("h4", {}, `선택이 갈린 카드 ${aggregate.splitCards.length}장`),
    aggregate.splitCards.length > 0
      ? h(
          "ul",
          { class: "aggregate-split-list" },
          aggregate.splitCards.map((card) =>
            h(
              "li",
              {},
              h("strong", {}, card.cardTitle),
              h("span", {}, ` · ${card.options.map((option) => `${option.optionLabel} ${option.count}명`).join(" / ")}`),
            ),
          ),
        )
      : h("p", { class: "muted" }, "아직 선택이 갈린 카드가 없어요."),
  );

  const cardList = h(
    "div",
    { class: "aggregate-card-list" },
    aggregate.cards.map((card) => {
      const week = card.week as Week;
      return h(
        "article",
        { class: `aggregate-card${card.split ? " is-split" : ""}` },
        h(
          "div",
          { class: "aggregate-card-head" },
          h(
            "div",
            {},
            h("span", { class: "aggregate-card-when" }, `${week}주차 · ${getDayLabel(card.day)}`),
            h("h4", { class: "aggregate-card-title" }, card.cardTitle),
          ),
          card.split ? h("span", { class: "diff-badge" }, "선택이 갈림") : null,
        ),
        h(
          "div",
          { class: "aggregate-options" },
          card.options.map((option) => {
            const percent = Math.round(option.ratio * 100);
            return h(
              "div",
              { class: "aggregate-option-row" },
              h(
                "div",
                { class: "aggregate-option-head" },
                h("span", { class: "aggregate-option-label" }, option.optionLabel),
                h("span", { class: "aggregate-option-count" }, `${option.count}명 · ${percent}%`),
              ),
              h(
                "progress",
                {
                  class: "aggregate-bar",
                  max: String(card.total),
                  value: String(option.count),
                  "aria-label": `${option.optionLabel}: ${card.total}명 중 ${option.count}명 (${percent}%)`,
                },
                `${option.count} / ${card.total}`,
              ),
            );
          }),
        ),
      );
    }),
  );

  return h(
    "div",
    { class: "aggregate-result", "aria-live": "polite" },
    h(
      "div",
      { class: "aggregate-summary-line" },
      h("strong", {}, `결과 ${aggregate.count}개`),
      h("span", { class: "muted" }, `시드 ${aggregate.seeds.join(", ")} · 팩 ${[...new Set(aggregate.packIds.map((id) => getPackById(id).title))].join(", ")}`),
    ),
    metricCards,
    h(
      "div",
      { class: "aggregate-two-col" },
      h("section", { class: "aggregate-section" }, h("h3", {}, "주차별 지표 평균"), weeklyTable),
      h(
        "section",
        { class: "aggregate-section" },
        h("h3", {}, "선택이 갈린 카드"),
        h("p", { class: "panel-hint" }, "같은 카드에서 친구들이 어떤 선택을 했는지 살펴보세요. 점수나 순위는 매기지 않아요."),
        splitSummary,
      ),
    ),
    h(
      "section",
      { class: "aggregate-section" },
      h("h3", {}, "카드별 선택 분포"),
      cardList,
    ),
  );
}

export function openClassroomAggregateModal(): void {
  let results: SharedResult[] = [];
  let errors: string[] = [];
  let selectedSeed = "all";

  openModal({
    title: "교실 비교(결과 모으기)",
    size: "xl",
    initialFocus: "close",
    body: (close) => {
      const errorsBox = h("ul", { class: "pack-errors", role: "alert", hidden: true });
      const statusBox = h("p", { class: "pack-status", role: "status" });
      const filterField = h("div", { class: "field aggregate-filter", hidden: true });
      const filterSelect = h("select", { id: "aggregate-seed-filter", class: "text-input select-input" }) as HTMLSelectElement;
      filterField.append(h("label", { for: "aggregate-seed-filter", class: "field-label" }, "시드로 골라 보기"), filterSelect);
      const loadedBox = h("div", { class: "aggregate-loaded" });
      const resultBox = h("div", { class: "aggregate-result-slot" });
      const clearButton = h("button", { type: "button", class: "btn btn-ghost btn-sm", hidden: true }, "불러온 결과 비우기");
      const countBadge = h("span", { class: "tag tag-accent" }, "결과 0개");

      const renderErrors = (): void => {
        if (errors.length === 0) {
          errorsBox.hidden = true;
          errorsBox.replaceChildren();
          return;
        }
        errorsBox.hidden = false;
        errorsBox.replaceChildren(...errors.slice(0, 14).map((message) => h("li", {}, message)));
      };

      const renderLoaded = (): void => {
        countBadge.textContent = `결과 ${results.length}개`;
        clearButton.hidden = results.length === 0;
        if (results.length === 0) {
          loadedBox.replaceChildren();
          return;
        }
        loadedBox.replaceChildren(
          h(
            "details",
            { class: "aggregate-loaded-details" },
            h("summary", {}, `불러온 결과 ${results.length}개 보기`),
            h(
              "ul",
              { class: "aggregate-loaded-list" },
              results.map((result) =>
                h(
                  "li",
                  {},
                  h("strong", {}, result.className),
                  h("span", {}, ` · 시드 ${result.seed} · ${getPackById(result.packId).title} · ${formatDateKorean(result.date)}`),
                ),
              ),
            ),
          ),
        );
      };

      const renderFilterAndResult = (): void => {
        const seeds = [...new Set(results.map((result) => result.seed))].sort((a, b) => a - b);
        if (selectedSeed !== "all" && !seeds.includes(Number(selectedSeed))) selectedSeed = "all";
        filterField.hidden = results.length === 0;
        filterSelect.replaceChildren(
          h("option", { value: "all" }, `전체 시드 (${results.length}개)`),
          ...seeds.map((seed) => h("option", { value: String(seed) }, `시드 ${seed} (${results.filter((item) => item.seed === seed).length}개)`)),
        );
        filterSelect.value = selectedSeed;
        const filtered = selectedSeed === "all" ? results : results.filter((item) => item.seed === Number(selectedSeed));
        resultBox.replaceChildren(buildAggregateView(aggregateClassroomResults(filtered)));
        renderLoaded();
      };

      const addResults = (incoming: SharedResult[], emptyMessage = "새로 불러온 결과가 없어요."): void => {
        if (incoming.length === 0) {
          if (errors.length === 0) statusBox.textContent = emptyMessage;
          renderErrors();
          return;
        }
        const merged = mergeSharedResults(results, incoming);
        results = merged.results;
        if (merged.added === 0 && merged.duplicates > 0) {
          statusBox.textContent = `이미 불러온 결과예요. 중복 ${merged.duplicates}개는 건너뛰었어요. (전체 ${results.length}개)`;
        } else if (merged.duplicates > 0) {
          statusBox.textContent = `결과 ${merged.added}개를 불러왔어요. 중복 ${merged.duplicates}개는 건너뛰었어요. (전체 ${results.length}개)`;
        } else {
          statusBox.textContent = `결과 ${merged.added}개를 불러왔어요. (전체 ${results.length}개)`;
        }
        renderErrors();
        renderFilterAndResult();
      };

      const readJsonFiles = async (files: FileList | null): Promise<void> => {
        if (!files || files.length === 0) return;
        errors = [];
        statusBox.textContent = "";
        const incoming: SharedResult[] = [];
        for (const file of Array.from(files)) {
          if (file.size > MAX_JSON_BYTES) {
            errors.push(`${file.name}: 파일이 너무 커요. 1.5MB 이하의 결과 JSON 파일을 골라 주세요.`);
            continue;
          }
          let parsed: unknown;
          try {
            parsed = JSON.parse(await file.text());
          } catch {
            errors.push(`${file.name}: JSON 문법을 읽지 못했어요.`);
            continue;
          }
          const items = Array.isArray(parsed) ? parsed : [parsed];
          let accepted = 0;
          for (const item of items) {
            const result = validateSharedResult(item);
            if (result) {
              incoming.push(result);
              accepted += 1;
            }
          }
          if (accepted === 0 && items.length > 0) {
            errors.push(`${file.name}: 이 앱의 결과 파일 형식이 아니에요.`);
          }
        }
        addResults(incoming);
      };

      const readQrFiles = async (files: FileList | null): Promise<void> => {
        if (!files || files.length === 0) return;
        errors = [];
        statusBox.textContent = "QR 이미지를 읽는 중이에요…";
        const incoming: SharedResult[] = [];
        for (const file of Array.from(files)) {
          if (file.size > MAX_IMAGE_BYTES) {
            errors.push(`${file.name}: 이미지가 너무 커요. 8MB 이하의 QR 이미지를 골라 주세요.`);
            continue;
          }
          try {
            const text = await decodeQrImage(file);
            if (!text) {
              errors.push(`${file.name}: 이미지에서 QR 코드를 찾지 못했어요. QR 부분이 크게 보이도록 다시 저장해 주세요.`);
              continue;
            }
            const result = decodeResultToken(text);
            if (!result) {
              errors.push(`${file.name}: 이 앱의 결과 QR 코드가 아니에요.`);
              continue;
            }
            incoming.push(result);
          } catch {
            errors.push(`${file.name}: 이미지를 읽지 못했어요. PNG·JPG 파일인지 확인해 주세요.`);
          }
        }
        addResults(incoming, "QR 이미지에서 결과를 찾지 못했어요.");
      };

      const jsonInput = h("input", {
        id: "aggregate-json-files",
        type: "file",
        accept: "application/json,.json",
        multiple: true,
        class: "sr-only",
        "aria-label": "결과 JSON 파일 여러 개 선택",
      }) as HTMLInputElement;
      jsonInput.addEventListener("change", () => {
        const files = jsonInput.files;
        void readJsonFiles(files);
        jsonInput.value = "";
      });

      const qrInput = h("input", {
        id: "aggregate-qr-files",
        type: "file",
        accept: "image/png,image/jpeg,image/webp,image/*",
        multiple: true,
        class: "sr-only",
        "aria-label": "결과 QR 이미지 파일 선택",
      }) as HTMLInputElement;
      qrInput.addEventListener("change", () => {
        const files = qrInput.files;
        void readQrFiles(files);
        qrInput.value = "";
      });

      const tokenInput = h("textarea", {
        id: "aggregate-token-input",
        name: "aggregateToken",
        class: "text-input code-area aggregate-token-area",
        rows: "2",
        spellcheck: "false",
        placeholder: "CSIM1:... 로 시작하는 QR 문자열을 붙여 넣으세요. 여러 개는 줄바꿈으로 구분해요.",
      }) as HTMLTextAreaElement;

      const loadTokens = (): void => {
        errors = [];
        statusBox.textContent = "";
        const tokens = tokenInput.value.split(/\s+/).map((token) => token.trim()).filter(Boolean);
        if (tokens.length === 0) {
          statusBox.textContent = "붙여 넣은 QR 문자열이 없어요.";
          renderErrors();
          return;
        }
        const incoming: SharedResult[] = [];
        tokens.forEach((token, index) => {
          const result = decodeResultToken(token);
          if (result) incoming.push(result);
          else errors.push(`${index + 1}번째 문자열: 이 앱의 결과 QR 문자열이 아니거나 손상되었어요.`);
        });
        addResults(incoming, "새로 불러온 결과가 없어요.");
        if (incoming.length > 0) tokenInput.value = "";
      };

      filterSelect.addEventListener("change", () => {
        selectedSeed = filterSelect.value;
        const filtered = selectedSeed === "all" ? results : results.filter((item) => item.seed === Number(selectedSeed));
        resultBox.replaceChildren(buildAggregateView(aggregateClassroomResults(filtered)));
      });

      clearButton.addEventListener("click", () => {
        results = [];
        errors = [];
        selectedSeed = "all";
        statusBox.textContent = "불러온 결과를 모두 비웠어요.";
        renderErrors();
        renderFilterAndResult();
      });

      const importPanel = (title: string, description: string, buttonLabel: string, onClick: () => void, extra?: HTMLElement | null): HTMLElement =>
        h(
          "section",
          { class: "aggregate-import-card" },
          h("h3", {}, title),
          h("p", { class: "field-help" }, description),
          h("button", { type: "button", class: "btn btn-secondary btn-sm", onClick }, buttonLabel),
          extra ?? null,
        );

      renderFilterAndResult();

      return h(
        "div",
        { class: "aggregate" },
        h(
          "p",
          { class: "compare-lead" },
          "학생 결과를 이 교사 기기로 모아 반 전체의 지표 평균·선택 분포를 살펴봐요. 불러온 결과는 이 창을 닫으면 사라지고 서버로 보내지 않아요.",
        ),
        h(
          "div",
          { class: "aggregate-import-grid" },
          importPanel(
            "결과 JSON 파일",
            "학생이 내려받은 결과 JSON을 여러 개 골라 한꺼번에 불러와요.",
            "JSON 파일 고르기",
            () => jsonInput.click(),
            jsonInput,
          ),
          importPanel(
            "QR 이미지 파일",
            "학생이 저장한 결과 QR 이미지(PNG·JPG)를 읽어요. 이 기기 안에서만 QR을 해석해요.",
            "QR 이미지 고르기",
            () => qrInput.click(),
            qrInput,
          ),
        ),
        h(
          "section",
          { class: "aggregate-import-card aggregate-token-card" },
          h("h3", {}, "QR 문자열 붙여넣기"),
          h("p", { class: "field-help" }, "학생이 복사한 QR 문자열을 붙여 넣어요. 여러 개는 줄바꿈으로 구분해요."),
          tokenInput,
          h("div", { class: "aggregate-token-actions" }, h("button", { type: "button", class: "btn btn-secondary btn-sm", onClick: loadTokens }, "문자열 불러오기")),
        ),
        errorsBox,
        statusBox,
        h("div", { class: "aggregate-loaded-bar" }, countBadge, clearButton),
        filterField,
        loadedBox,
        resultBox,
        h(
          "div",
          { class: "modal-inline-actions" },
          h("button", { type: "button", class: "btn btn-primary", onClick: () => close() }, "닫기"),
        ),
      );
    },
  });
}
