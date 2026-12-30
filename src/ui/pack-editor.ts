// 교사용 팩 편집: 카드 편집 폼(제목·상황·선택지·효과·반응, 실시간 미리보기·밸런스 경고)과
// JSON 편집 탭을 함께 제공한다. 사용자 팩은 이 기기의 localStorage에만 저장된다.

import { store } from "../app/store.ts";
import { CARD_CATEGORY_LABELS } from "../data/content.ts";
import { METRIC_KEYS, METRIC_LABEL } from "../domain/metrics.ts";
import {
  addCardForWeek,
  applyRuleTarget,
  balanceFlagCount,
  balanceMessagesForCard,
  clonePackAsCustom,
  removeCardFromWeek,
  ruleConditionKind,
  ruleTargetOf,
  setRuleCondition,
  type RuleConditionKind,
  type RuleTarget,
} from "../domain/pack-form.ts";
import { getBuiltInPacks, getCustomPacks, validateCustomPack } from "../domain/packs.ts";
import type { CardCategory, ContentPack, DecisionCard, DecisionOption, EffectRule, Week } from "../domain/types.ts";
import { tagList } from "./components.ts";
import { h } from "./dom.ts";
import { iconTrash } from "./icons.ts";
import { openConfirmDialog, openModal } from "./modal.ts";

const CATEGORY_KEYS = Object.keys(CARD_CATEGORY_LABELS) as CardCategory[];

function downloadText(filename: string, text: string, type = "application/json"): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

export function openPackEditor(): void {
  openModal({
    title: "교사용 팩 편집",
    size: "xl",
    initialFocus: "close",
    onClose: () => {
      // 편집 중 저장한 팩이 홈의 팩 목록에 바로 보이도록 모달이 닫힌 뒤 화면을 새로 그린다.
      window.dispatchEvent(new Event("classroom-sim:refresh"));
    },
    body: (close) => {
      let draft: ContentPack | null = null;
      let activeTab: "form" | "json" = "form";
      let currentCardId = "";

      const baseSelect = h("select", { id: "pack-base", class: "text-input select-input" }) as HTMLSelectElement;
      const formRoot = h("div", { class: "pack-form-root" });
      const jsonTextarea = h("textarea", {
        id: "pack-json",
        class: "text-input code-area",
        rows: "16",
        spellcheck: "false",
        autocomplete: "off",
        "aria-describedby": "pack-json-help",
      }) as HTMLTextAreaElement;
      const tabForm = h(
        "button",
        { type: "button", role: "tab", id: "pack-tab-form", class: "pack-tab", "aria-selected": "true", "aria-controls": "pack-panel-form" },
        "카드 편집",
      ) as HTMLButtonElement;
      const tabJson = h(
        "button",
        { type: "button", role: "tab", id: "pack-tab-json", class: "pack-tab", "aria-selected": "false", "aria-controls": "pack-panel-json", tabindex: "-1" },
        "JSON",
      ) as HTMLButtonElement;
      const tabList = h("div", { class: "pack-tabs", role: "tablist", "aria-label": "팩 편집 방식" }, tabForm, tabJson);
      const formPanel = h("div", { id: "pack-panel-form", role: "tabpanel", "aria-labelledby": "pack-tab-form", class: "pack-tab-panel" }, formRoot);
      const jsonPanel = h(
        "div",
        { id: "pack-panel-json", role: "tabpanel", "aria-labelledby": "pack-tab-json", class: "pack-tab-panel", hidden: true },
        h("label", { for: "pack-json", class: "field-label" }, "팩 JSON"),
        jsonTextarea,
        h(
          "p",
          { class: "pack-editor-help", id: "pack-json-help" },
          "JSON은 시나리오 팩과 같은 형식이에요. kind는 \"mini\", packId는 custom-으로 시작해야 하고, 주차별 의사결정 카드 1~4장과 사건 카드 2장이 필요해요. 자세한 규칙은 docs/improvement-plan.md를 참고하세요.",
        ),
      );
      const errorsBox = h("ul", { class: "pack-errors", role: "alert", hidden: true });
      const statusBox = h("p", { class: "pack-status", role: "status" });
      const fileInput = h("input", {
        type: "file",
        accept: "application/json,.json",
        class: "sr-only",
        id: "pack-file",
        "aria-label": "팩 JSON 파일 선택",
      }) as HTMLInputElement;
      const deleteButton = h(
        "button",
        { type: "button", class: "btn btn-ghost btn-text-danger", hidden: true },
        iconTrash(),
        h("span", {}, "이 사용자 팩 삭제"),
      ) as HTMLButtonElement;

      function setStatus(message: string): void {
        statusBox.textContent = message;
      }

      function showErrors(messages: readonly string[]): void {
        errorsBox.replaceChildren();
        if (messages.length === 0) {
          errorsBox.hidden = true;
          return;
        }
        errorsBox.hidden = false;
        errorsBox.replaceChildren(...messages.slice(0, 30).map((message) => h("li", {}, message)));
      }

      function clearMessages(): void {
        errorsBox.hidden = true;
        errorsBox.replaceChildren();
        statusBox.textContent = "";
      }

      function syncJsonFromDraft(): void {
        if (draft) jsonTextarea.value = JSON.stringify(draft, null, 2);
      }

      function currentPackId(): string {
        if (activeTab === "json") {
          try {
            const parsed = JSON.parse(jsonTextarea.value) as { packId?: unknown };
            return typeof parsed.packId === "string" ? parsed.packId : "";
          } catch {
            return "";
          }
        }
        return draft?.packId ?? "";
      }

      function syncDeleteButton(): void {
        const packId = currentPackId();
        deleteButton.hidden = !packId || !getCustomPacks().some((pack) => pack.packId === packId);
      }

      function refreshBaseOptions(selectValue?: string): void {
        const custom = getCustomPacks();
        const builtins = getBuiltInPacks();
        baseSelect.replaceChildren(
          ...(custom.length > 0
            ? [
                h(
                  "optgroup",
                  { label: "내 사용자 팩 (편집)" },
                  custom.map((pack) => h("option", { value: `custom:${pack.packId}` }, `${pack.title} · ${pack.packId}`)),
                ),
              ]
            : []),
          h(
            "optgroup",
            { label: "기본 팩 복제 (템플릿)" },
            builtins.map((pack) =>
              h(
                "option",
                { value: `builtin:${pack.packId}` },
                `${pack.title} · ${pack.kind === "mini" ? "짧은 4주" : "긴 4주"} · ${pack.packId}`,
              ),
            ),
          ),
        );
        if (selectValue) baseSelect.value = selectValue;
        if (!baseSelect.value && baseSelect.options.length > 0) baseSelect.selectedIndex = 0;
      }

      function selectedPack(): ContentPack | null {
        const value = baseSelect.value;
        if (value.startsWith("custom:")) {
          return getCustomPacks().find((pack) => pack.packId === value.slice("custom:".length)) ?? null;
        }
        if (value.startsWith("builtin:")) {
          const source = getBuiltInPacks().find((pack) => pack.packId === value.slice("builtin:".length));
          return source ? clonePackAsCustom(source, getCustomPacks().map((pack) => pack.packId)) : null;
        }
        return null;
      }

      function applyTabUi(): void {
        const isForm = activeTab === "form";
        tabForm.setAttribute("aria-selected", isForm ? "true" : "false");
        tabJson.setAttribute("aria-selected", isForm ? "false" : "true");
        tabForm.tabIndex = isForm ? 0 : -1;
        tabJson.tabIndex = isForm ? -1 : 0;
        formPanel.hidden = !isForm;
        jsonPanel.hidden = isForm;
      }

      function buildPreview(pack: ContentPack, card: DecisionCard): HTMLElement {
        const theme = pack.weekThemes?.[card.week] ?? `${card.week}주차 이야기`;
        return h(
          "div",
          { class: "pack-preview-card" },
          h("p", { class: "eyebrow" }, `${card.week}주차 · ${theme} · ${CARD_CATEGORY_LABELS[card.category] ?? card.category}`),
          h("h4", { class: "pack-preview-card-title" }, card.title || "카드 제목을 적어 주세요"),
          h("p", { class: "pack-preview-situation" }, card.situation || "상황 설명을 적어 주세요. (80~220자)"),
          h("p", { class: "pack-preview-question" }, card.question || "학생들에게 던질 질문을 적어 주세요."),
          h(
            "div",
            { class: "pack-preview-options" },
            card.options.map((option, index) =>
              h(
                "div",
                { class: "pack-preview-option" },
                h("span", { class: "option-letter", "aria-hidden": "true" }, optionLetter(index)),
                h(
                  "div",
                  { class: "pack-preview-option-copy" },
                  h("strong", {}, option.label || "선택지 이름"),
                  h("span", {}, option.detail || "선택지 설명"),
                  tagList(option.tags, "tag-list tag-list-tight"),
                ),
              ),
            ),
          ),
          card.reflectionPrompt
            ? h("p", { class: "pack-preview-reflection" }, `잠깐 생각해 보기: ${card.reflectionPrompt}`)
            : null,
          h("p", { class: "pack-preview-stats" }, `선택지 ${card.options.length}개 · 주차별 카드 ${pack.decisionCards.filter((item) => item.week === card.week).length}장`),
        );
      }

      function buildBalanceBox(pack: ContentPack, cardId: string): HTMLElement {
        const messages = balanceMessagesForCard(pack, cardId);
        const totalFlags = balanceFlagCount(pack);
        return h(
          "div",
          { class: "pack-balance-box" },
          h(
            "div",
            { class: "pack-balance-head" },
            h("h4", {}, "밸런스 참고"),
            totalFlags > 0
              ? h("span", { class: "tag" }, `전체 참고 ${totalFlags}곳`)
              : h("span", { class: "tag tag-accent" }, "쏠림 없음"),
          ),
          h(
            "p",
            { class: "pack-balance-summary", role: "status" },
            messages.length === 0
              ? "이 카드의 선택지는 한쪽으로 치우치지 않았어요."
              : `이 카드에서 참고할 점이 ${messages.length}개 있어요.`,
          ),
          messages.length > 0
            ? h("ul", { class: "pack-balance-list" }, messages.map((message) => h("li", {}, message)))
            : null,
          h(
            "p",
            { class: "panel-hint" },
            "모든 지표가 유리하거나 불리한 선택지는 학생에게 ‘정답’처럼 보일 수 있어요. 이 안내는 참고용이며 저장을 막지 않아요.",
          ),
        );
      }

      function saveDraftFromForm(): void {
        if (!draft) return;
        clearMessages();
        const result = store.saveCustomPack(draft);
        if (!result.ok || !result.pack) {
          showErrors(result.errors);
            setStatus(`저장하지 못했어요. 고칠 곳이 ${result.errors.length}개 있어요.`);
          return;
        }
        afterSaved(result.pack);
      }

      function afterSaved(saved: ContentPack): void {
        draft = structuredClone(saved);
        if (!draft.decisionCards.some((card) => card.id === currentCardId)) {
          currentCardId = draft.decisionCards[0]?.id ?? "";
        }
        refreshBaseOptions(`custom:${draft.packId}`);
        syncJsonFromDraft();
        clearMessages();
        renderForm();
        syncDeleteButton();
        setStatus("사용자 팩을 저장했어요. 홈의 시나리오 팩 목록에서 고를 수 있어요.");
      }

      function renderForm(focusId?: string): void {
        formRoot.replaceChildren();
        if (!draft) return;
        const pack = draft;
        let card = pack.decisionCards.find((item) => item.id === currentCardId);
        if (!card) {
          card = pack.decisionCards[0];
          currentCardId = card?.id ?? "";
        }
        if (!card) {
          formRoot.appendChild(h("p", { class: "muted" }, "편집할 의사결정 카드가 없어요. JSON 탭에서 카드를 추가해 주세요."));
          return;
        }
        const activeCard = card;
        const previewBox = h("div", { class: "pack-preview-slot" });
        const balanceBox = h("div", { class: "pack-balance-slot" });

        function updateDerived(): void {
          if (!draft) return;
          const latestCard = draft.decisionCards.find((item) => item.id === currentCardId) ?? draft.decisionCards[0];
          jsonTextarea.value = JSON.stringify(draft, null, 2);
          if (!latestCard) return;
          previewBox.replaceChildren(buildPreview(draft, latestCard));
          balanceBox.replaceChildren(buildBalanceBox(draft, latestCard.id));
        }

        // 팩 정보
        const titleInput = h("input", {
          id: "pack-title",
          type: "text",
          class: "text-input",
          maxlength: "60",
          value: pack.title,
          autocomplete: "off",
          onInput: (event: Event) => {
            pack.title = (event.currentTarget as HTMLInputElement).value;
            updateDerived();
          },
        });
        const difficultySelect = h(
          "select",
          {
            id: "pack-difficulty",
            class: "text-input select-input",
            onChange: (event: Event) => {
              pack.difficulty = (event.currentTarget as HTMLSelectElement).value as ContentPack["difficulty"];
              updateDerived();
            },
          },
          h("option", { value: "elem" }, "초5~6"),
          h("option", { value: "middle" }, "중1~3"),
          h("option", { value: "high" }, "고1"),
        ) as HTMLSelectElement;
        difficultySelect.value = pack.difficulty ?? "elem";
        const descriptionInput = h("textarea", {
          id: "pack-description",
          class: "text-input",
          rows: "2",
          maxlength: "160",
          onInput: (event: Event) => {
            pack.description = (event.currentTarget as HTMLTextAreaElement).value;
            updateDerived();
          },
        }) as HTMLTextAreaElement;
        descriptionInput.value = pack.description ?? "";

        const infoSection = h(
          "section",
          { class: "pack-form-section" },
          h("h3", {}, "팩 정보"),
          h(
            "div",
            { class: "pack-form-info-grid" },
            h("div", { class: "field pack-info-title" }, h("label", { for: "pack-title", class: "field-label" }, "팩 제목"), titleInput),
            h("div", { class: "field pack-info-difficulty" }, h("label", { for: "pack-difficulty", class: "field-label" }, "난이도"), difficultySelect),
            h("div", { class: "field pack-info-description" }, h("label", { for: "pack-description", class: "field-label" }, "팩 설명"), descriptionInput),
          ),
          h(
            "p",
            { class: "field-help" },
            `팩 ID: ${pack.packId} · 사용자 팩은 이 브라우저에만 저장돼요. 학생 8명·사건 카드 8장·성찰 질문은 템플릿/JSON에서 유지돼요.`,
          ),
        );

        // 카드 선택·추가·삭제
        const cardSelect = h(
          "select",
          {
            id: "pack-card-select",
            class: "text-input select-input",
            onChange: (event: Event) => {
              currentCardId = (event.currentTarget as HTMLSelectElement).value;
              renderForm("pack-card-select");
            },
          },
          ([1, 2, 3, 4] as Week[]).map((week) =>
            h(
              "optgroup",
              { label: `${week}주차` },
              pack.decisionCards
                .filter((item) => item.week === week)
                .map((item, index) =>
                  h("option", { value: item.id }, `${week}주차 카드 ${index + 1} · ${item.title}`),
                ),
            ),
          ),
        ) as HTMLSelectElement;
        cardSelect.value = activeCard.id;
        const weekCount = pack.decisionCards.filter((item) => item.week === activeCard.week).length;
        const addCardButton = h(
          "button",
          {
            type: "button",
            class: "btn btn-secondary btn-sm",
            disabled: weekCount >= 4,
            onClick: () => {
              if (!draft) return;
              const added = addCardForWeek(draft, activeCard.week);
              if (!added.cardId) return;
              draft = added.pack;
              currentCardId = added.cardId;
              syncJsonFromDraft();
              renderForm("pack-card-select");
              setStatus(`${activeCard.week}주차에 카드를 추가했어요. 저장해야 홈의 팩 목록에 반영돼요.`);
            },
          },
          h("span", {}, "이 주차 카드 추가"),
        ) as HTMLButtonElement;
        const deleteCardButton = h(
          "button",
          {
            type: "button",
            class: "btn btn-ghost btn-sm btn-text-danger",
            disabled: weekCount <= 1,
            onClick: () => {
              if (!draft) return;
              const index = draft.decisionCards.findIndex((item) => item.id === activeCard.id);
              draft = removeCardFromWeek(draft, activeCard.id);
              const next = draft.decisionCards[Math.min(index, draft.decisionCards.length - 1)] ?? draft.decisionCards[0];
              currentCardId = next?.id ?? "";
              syncJsonFromDraft();
              renderForm("pack-card-select");
              setStatus("카드를 삭제했어요. 주차마다 최소 1장은 남아야 해요.");
            },
          },
          h("span", {}, "이 카드 삭제"),
        ) as HTMLButtonElement;
        const cardNav = h(
          "div",
          { class: "pack-card-nav" },
          h("div", { class: "field pack-card-select-field" }, h("label", { for: "pack-card-select", class: "field-label" }, "편집할 의사결정 카드"), cardSelect),
          h("div", { class: "pack-card-nav-actions" }, addCardButton, deleteCardButton),
        );

        // 카드 기본 필드
        const situationCount = h("span", { class: "char-count", "aria-hidden": "true" }, `${activeCard.situation.length}/220`);
        const titleField = h("input", {
          id: "pack-card-title",
          type: "text",
          class: "text-input",
          maxlength: "30",
          value: activeCard.title,
          autocomplete: "off",
          onInput: (event: Event) => {
            const value = (event.currentTarget as HTMLInputElement).value;
            activeCard.title = value;
            const selectedOption = cardSelect.querySelector<HTMLOptionElement>(`option[value="${CSS.escape(activeCard.id)}"]`);
            if (selectedOption) selectedOption.textContent = `${activeCard.week}주차 카드 ${pack.decisionCards.filter((item) => item.week === activeCard.week).findIndex((item) => item.id === activeCard.id) + 1} · ${value}`;
            updateDerived();
          },
        });
        const categorySelect = h(
          "select",
          {
            id: "pack-card-category",
            class: "text-input select-input",
            onChange: (event: Event) => {
              activeCard.category = (event.currentTarget as HTMLSelectElement).value as CardCategory;
              updateDerived();
            },
          },
          CATEGORY_KEYS.map((key) => h("option", { value: key }, CARD_CATEGORY_LABELS[key] ?? key)),
        ) as HTMLSelectElement;
        categorySelect.value = activeCard.category;
        const situationInput = h("textarea", {
          id: "pack-card-situation",
          class: "text-input",
          rows: "4",
          maxlength: "220",
          "aria-describedby": "pack-card-situation-help",
          onInput: (event: Event) => {
            const value = (event.currentTarget as HTMLTextAreaElement).value;
            activeCard.situation = value;
            situationCount.textContent = `${value.length}/220`;
            updateDerived();
          },
        }) as HTMLTextAreaElement;
        situationInput.value = activeCard.situation;
        const questionInput = h("input", {
          id: "pack-card-question",
          type: "text",
          class: "text-input",
          maxlength: "60",
          value: activeCard.question,
          autocomplete: "off",
          onInput: (event: Event) => {
            activeCard.question = (event.currentTarget as HTMLInputElement).value;
            updateDerived();
          },
        });
        const reflectionInput = h("input", {
          id: "pack-card-reflection",
          type: "text",
          class: "text-input",
          maxlength: "80",
          value: activeCard.reflectionPrompt ?? "",
          autocomplete: "off",
          placeholder: "예: 이 선택에서 가장 고민한 점은 무엇인가요? (선택)",
          onInput: (event: Event) => {
            const value = (event.currentTarget as HTMLInputElement).value;
            if (value.trim() === "") delete activeCard.reflectionPrompt;
            else activeCard.reflectionPrompt = value;
            updateDerived();
          },
        });

        const cardBasics = h(
          "div",
          { class: "pack-card-basics" },
          h("div", { class: "field" }, h("label", { for: "pack-card-title", class: "field-label" }, "카드 제목 (1~30자)"), titleField),
          h("div", { class: "field" }, h("label", { for: "pack-card-category", class: "field-label" }, "분류"), categorySelect),
          h(
            "div",
            { class: "field pack-field-wide" },
            h("label", { for: "pack-card-situation", class: "field-label" }, "상황 설명 (80~220자)"),
            situationInput,
            h("div", { class: "prediction-meta" }, h("p", { id: "pack-card-situation-help", class: "field-help" }, "학생이 선택하기 전에 읽는 장면이에요. 80자 이상으로 충분히 설명해 주세요."), situationCount),
          ),
          h("div", { class: "field" }, h("label", { for: "pack-card-question", class: "field-label" }, "질문 (1~60자)"), questionInput),
          h(
            "div",
            { class: "field" },
            h("label", { for: "pack-card-reflection", class: "field-label" }, "성찰 질문 (선택, 최대 80자)"),
            reflectionInput,
            h("p", { class: "field-help" }, "비워 두면 결과 화면의 ‘잠깐 생각해 보기’가 표시되지 않아요."),
          ),
        );

        // 선택지 편집
        function buildReactionRows(option: DecisionOption): HTMLElement {
          const rows = option.studentReactions.map((reaction, reactionIndex) => {
            const studentSelect = h(
              "select",
              {
                class: "text-input select-input pack-reaction-student",
                "aria-label": `반응 ${reactionIndex + 1} 학생`,
                onChange: (event: Event) => {
                  reaction.studentId = (event.currentTarget as HTMLSelectElement).value;
                  updateDerived();
                },
              },
              pack.students.map((student) => h("option", { value: student.id }, student.name)),
            ) as HTMLSelectElement;
            studentSelect.value = reaction.studentId;
            const textInput = h("input", {
              type: "text",
              class: "text-input pack-reaction-text",
              maxlength: "70",
              value: reaction.text,
              autocomplete: "off",
              "aria-label": `반응 ${reactionIndex + 1} 문장`,
              onInput: (event: Event) => {
                reaction.text = (event.currentTarget as HTMLInputElement).value;
                updateDerived();
              },
            });
            const removeButton = h(
              "button",
              {
                type: "button",
                class: "btn btn-ghost btn-sm pack-icon-danger",
                "aria-label": `반응 ${reactionIndex + 1} 삭제`,
                disabled: option.studentReactions.length <= 2,
                onClick: () => {
                  option.studentReactions.splice(reactionIndex, 1);
                  renderForm();
                },
              },
              "삭제",
            ) as HTMLButtonElement;
            return h("div", { class: "pack-reaction-row" }, studentSelect, textInput, removeButton);
          });
          const used = new Set(option.studentReactions.map((reaction) => reaction.studentId));
          const available = pack.students.find((student) => !used.has(student.id));
          const addButton = h(
            "button",
            {
              type: "button",
              class: "btn btn-secondary btn-sm",
              disabled: option.studentReactions.length >= 3 || !available,
              onClick: () => {
                if (!available) return;
                option.studentReactions.push({ studentId: available.id, text: "이 선택을 지켜보며 생각이 조금 달라졌어요." });
                renderForm();
              },
            },
            "학생 반응 추가",
          ) as HTMLButtonElement;
          return h("div", { class: "pack-reactions" }, h("div", { class: "pack-reactions-head" }, h("span", { class: "field-label" }, "학생 반응 (2~3개)"), addButton), h("div", { class: "pack-reaction-list" }, rows));
        }

        function buildEffectRow(option: DecisionOption, rule: EffectRule, ruleIndex: number): HTMLElement {
          const target = ruleTargetOf(rule);
          const metricSelect = h(
            "select",
            {
              class: "text-input select-input",
              "aria-label": `효과 ${ruleIndex + 1} 지표`,
              onChange: (event: Event) => {
                rule.metric = (event.currentTarget as HTMLSelectElement).value as EffectRule["metric"];
                updateDerived();
              },
            },
            METRIC_KEYS.map((key) => h("option", { value: key }, METRIC_LABEL[key])),
          ) as HTMLSelectElement;
          metricSelect.value = rule.metric;
          const baseInput = h("input", {
            type: "number",
            class: "text-input pack-base-input",
            min: "-15",
            max: "15",
            step: "1",
            value: String(rule.base),
            "aria-label": `효과 ${ruleIndex + 1} 기본값 (-15~15, 0 제외)`,
            onInput: (event: Event) => {
              const value = Number((event.currentTarget as HTMLInputElement).value);
              rule.base = Number.isFinite(value) ? value : 0;
              updateDerived();
            },
          });
          const targetSelect = h(
            "select",
            {
              class: "text-input select-input",
              "aria-label": `효과 ${ruleIndex + 1} 적용 대상`,
              onChange: (event: Event) => {
                applyRuleTarget(rule, (event.currentTarget as HTMLSelectElement).value as RuleTarget, pack);
                renderForm();
              },
            },
            h("option", { value: "all" }, "전체 학생"),
            h("option", { value: "condition" }, "조건에 맞는 학생"),
            activeCard.focusStudentIds && activeCard.focusStudentIds.length > 0
              ? h("option", { value: "selected" }, "이 카드의 선택 학생")
              : null,
          ) as HTMLSelectElement;
          targetSelect.value = target;
          const reasonInput = h("input", {
            type: "text",
            class: "text-input",
            maxlength: "60",
            value: rule.reason,
            autocomplete: "off",
            "aria-label": `효과 ${ruleIndex + 1} 이유 문장`,
            onInput: (event: Event) => {
              rule.reason = (event.currentTarget as HTMLInputElement).value;
              updateDerived();
            },
          });
          const removeButton = h(
            "button",
            {
              type: "button",
              class: "btn btn-ghost btn-sm pack-icon-danger",
              "aria-label": `효과 ${ruleIndex + 1} 삭제`,
              disabled: option.effects.length <= 1,
              onClick: () => {
                option.effects.splice(ruleIndex, 1);
                renderForm();
              },
            },
            "삭제",
          ) as HTMLButtonElement;

          let conditionRow: HTMLElement | null = null;
          if (target === "condition") {
            const kind = ruleConditionKind(rule);
            const kindSelect = h(
              "select",
              {
                class: "text-input select-input",
                "aria-label": `효과 ${ruleIndex + 1} 조건 종류`,
                onChange: (event: Event) => {
                  setRuleCondition(rule, (event.currentTarget as HTMLSelectElement).value as RuleConditionKind, pack);
                  renderForm();
                },
              },
              h("option", { value: "student" }, "특정 학생"),
              h("option", { value: "relation" }, "친구 관계"),
              h("option", { value: "note" }, "관찰 메모에 낱말 포함"),
            ) as HTMLSelectElement;
            kindSelect.value = kind;
            let valueControl: HTMLElement;
            if (kind === "student") {
              const studentSelect = h(
                "select",
                {
                  class: "text-input select-input",
                  "aria-label": `효과 ${ruleIndex + 1} 조건 학생`,
                  onChange: (event: Event) => {
                    setRuleCondition(rule, "student", pack, (event.currentTarget as HTMLSelectElement).value);
                    updateDerived();
                  },
                },
                pack.students.map((student) => h("option", { value: student.id }, `${student.name} (${student.id})`)),
              ) as HTMLSelectElement;
              studentSelect.value = rule.per?.studentId ?? pack.students[0]?.id ?? "";
              valueControl = studentSelect;
            } else if (kind === "relation") {
              const relationSelect = h(
                "select",
                {
                  class: "text-input select-input",
                  "aria-label": `효과 ${ruleIndex + 1} 조건 관계`,
                  onChange: (event: Event) => {
                    setRuleCondition(rule, "relation", pack, (event.currentTarget as HTMLSelectElement).value);
                    updateDerived();
                  },
                },
                h("option", { value: "close" }, "가까운 친구 관계"),
                h("option", { value: "awkward" }, "어색한 관계"),
              ) as HTMLSelectElement;
              relationSelect.value = rule.per?.relation ?? "close";
              valueControl = relationSelect;
            } else {
              const noteInput = h("input", {
                type: "text",
                class: "text-input",
                maxlength: "20",
                value: rule.per?.noteIncludes ?? "",
                placeholder: "예: 조용",
                "aria-label": `효과 ${ruleIndex + 1} 조건 관찰 메모 낱말`,
                onInput: (event: Event) => {
                  const input = event.currentTarget as HTMLInputElement;
                  rule.appliesTo = "condition";
                  rule.per = { noteIncludes: input.value.trim().slice(0, 20) || "조용" };
                  updateDerived();
                },
                onBlur: (event: Event) => {
                  const input = event.currentTarget as HTMLInputElement;
                  input.value = rule.per?.noteIncludes ?? "조용";
                },
              });
              valueControl = noteInput;
            }
            conditionRow = h(
              "div",
              { class: "pack-condition-row" },
              h("label", { class: "pack-mini-field" }, h("span", {}, "조건 종류"), kindSelect),
              h("label", { class: "pack-mini-field pack-condition-value" }, h("span", {}, "조건 값"), valueControl),
            );
          }

          return h(
            "div",
            { class: "pack-effect-row" },
            h(
              "div",
              { class: "pack-effect-main" },
              h("label", { class: "pack-mini-field" }, h("span", {}, "지표"), metricSelect),
              h("label", { class: "pack-mini-field pack-base-field-inline" }, h("span", {}, "기본값"), baseInput),
              h("label", { class: "pack-mini-field" }, h("span", {}, "적용 대상"), targetSelect),
              h("label", { class: "pack-mini-field pack-reason-field" }, h("span", {}, "이유 문장"), reasonInput),
              removeButton,
            ),
            conditionRow,
          );
        }

        function buildOptionEditor(option: DecisionOption, optionIndex: number): HTMLElement {
          const summaryLabel = h("span", { class: "pack-option-summary-label" }, `선택지 ${optionLetter(optionIndex)} · ${option.label || "이름 없음"}`);
          const labelInput = h("input", {
            type: "text",
            class: "text-input",
            maxlength: "30",
            value: option.label,
            autocomplete: "off",
            "aria-label": `선택지 ${optionLetter(optionIndex)} 이름`,
            onInput: (event: Event) => {
              option.label = (event.currentTarget as HTMLInputElement).value;
              summaryLabel.textContent = `선택지 ${optionLetter(optionIndex)} · ${option.label || "이름 없음"}`;
              updateDerived();
            },
          });
          const detailInput = h("textarea", {
            class: "text-input",
            rows: "2",
            maxlength: "120",
            "aria-label": `선택지 ${optionLetter(optionIndex)} 설명`,
            onInput: (event: Event) => {
              option.detail = (event.currentTarget as HTMLTextAreaElement).value;
              updateDerived();
            },
          }) as HTMLTextAreaElement;
          detailInput.value = option.detail;
          const tagsInput = h("input", {
            type: "text",
            class: "text-input",
            value: option.tags.join(", "),
            autocomplete: "off",
            placeholder: "예: 공정, 배려",
            "aria-label": `선택지 ${optionLetter(optionIndex)} 태그 (쉼표로 구분)`,
            onInput: (event: Event) => {
              option.tags = (event.currentTarget as HTMLInputElement).value
                .split(/[,，]/)
                .map((tag) => tag.trim())
                .filter(Boolean);
              updateDerived();
            },
          });

          const effectsList = h(
            "div",
            { class: "pack-effect-list" },
            option.effects.map((rule, ruleIndex) => buildEffectRow(option, rule, ruleIndex)),
          );
          const addEffectButton = h(
            "button",
            {
              type: "button",
              class: "btn btn-secondary btn-sm",
              disabled: option.effects.length >= 8,
              onClick: () => {
                option.effects.push({
                  metric: "participation",
                  base: 3,
                  appliesTo: "all",
                  reason: "선택의 영향이 교실에 이어져요.",
                });
                renderForm();
              },
            },
            "효과 규칙 추가",
          ) as HTMLButtonElement;
          const effectsFieldset = h(
            "fieldset",
            { class: "pack-effects-fieldset" },
            h("legend", {}, "효과 규칙 ", h("span", { class: "optional" }, "(최소 1개 · 기본값은 -15~15의 0이 아닌 정수)")),
            effectsList,
            addEffectButton,
          );

          const reactionRows = buildReactionRows(option);
          const removeOptionButton = h(
            "button",
            {
              type: "button",
              class: "btn btn-ghost btn-sm btn-text-danger",
              disabled: activeCard.options.length <= 2,
              onClick: () => {
                activeCard.options.splice(optionIndex, 1);
                renderForm();
              },
            },
            "이 선택지 삭제",
          ) as HTMLButtonElement;

          return h(
            "details",
            { class: "pack-option-editor", open: true },
            h("summary", { class: "pack-option-summary" }, summaryLabel, h("span", { class: "muted" }, ` · 효과 ${option.effects.length}개`)),
            h(
              "div",
              { class: "pack-option-body" },
              h(
                "div",
                { class: "pack-option-basics" },
                h("div", { class: "field pack-option-label-field" }, h("label", { class: "field-label" }, "선택지 이름 (1~30자)", labelInput)),
                h("div", { class: "field pack-option-tags-field" }, h("label", { class: "field-label" }, "태그 (쉼표로 구분, 1~4개 · 각 1~10자)", tagsInput)),
                h("div", { class: "field pack-field-wide" }, h("label", { class: "field-label" }, "선택지 설명 (1~120자)", detailInput)),
              ),
              effectsFieldset,
              reactionRows,
              h("div", { class: "pack-option-foot" }, removeOptionButton),
            ),
          );
        }

        const optionsFieldset = h(
          "fieldset",
          { class: "pack-options-fieldset" },
          h("legend", {}, "선택지 ", h("span", { class: "optional" }, "(2~4개)")),
          activeCard.options.map((option, optionIndex) => buildOptionEditor(option, optionIndex)),
        );
        const addOptionButton = h(
          "button",
          {
            type: "button",
            class: "btn btn-secondary btn-sm",
            disabled: activeCard.options.length >= 4,
            onClick: () => {
              const usedIds = new Set(activeCard.options.map((option) => option.id));
              let counter = activeCard.options.length + 1;
              let id = `option-${counter}`;
              while (usedIds.has(id)) {
                counter += 1;
                id = `option-${counter}`;
              }
              const reactionStudents = pack.students.slice(0, 3);
              activeCard.options.push({
                id,
                label: "새 선택지",
                detail: "이 선택지가 어떤 결과를 낳을지 설명을 적어 주세요.",
                tags: ["배려"],
                effects: [
                  {
                    metric: "participation",
                    base: 3,
                    appliesTo: "all",
                    reason: "새 선택의 영향이 교실에 이어져요.",
                  },
                ],
                studentReactions: reactionStudents.map((student, index) => ({
                  studentId: student.id,
                  text:
                    index === 0
                      ? "이 선택을 보며 마음이 조금 놓였어요."
                      : index === 1
                        ? "다른 친구들은 어떻게 느꼈을지 궁금해요."
                        : "다음에는 이런 방법도 써 보고 싶어요.",
                })),
              });
              updateDerived();
              renderForm();
            },
          },
          h("span", {}, "선택지 추가"),
        ) as HTMLButtonElement;

        const cardEditor = h(
          "div",
          { class: "pack-card-editor" },
          h("h3", { class: "pack-card-editor-title" }, `${activeCard.week}주차 의사결정 카드 편집`),
          cardBasics,
          optionsFieldset,
          h("div", { class: "pack-option-add-row" }, addOptionButton),
          h(
            "div",
            { class: "pack-editor-actions" },
            h("button", { type: "button", class: "btn btn-primary", onClick: () => saveDraftFromForm() }, "검증하고 저장"),
          ),
        );

        const side = h(
          "aside",
          { class: "pack-form-side" },
          h("section", { class: "pack-form-section pack-preview-section" }, h("h3", {}, "카드 미리보기"), previewBox),
          h("section", { class: "pack-form-section pack-balance-section" }, balanceBox),
        );

        formRoot.append(
          infoSection,
          h("section", { class: "pack-form-section" }, h("h3", {}, "의사결정 카드"), cardNav),
          h("div", { class: "pack-form-layout" }, cardEditor, side),
        );
        updateDerived();
        if (focusId) {
          const target = formRoot.querySelector<HTMLElement>(`#${focusId}`);
          target?.focus();
        }
      }

      function loadPackIntoEditor(pack: ContentPack, message = ""): void {
        draft = structuredClone(pack);
        currentCardId = draft.decisionCards[0]?.id ?? "";
        activeTab = "form";
        applyTabUi();
        syncJsonFromDraft();
        renderForm();
        syncDeleteButton();
        showErrors([]);
        setStatus(message);
      }

      function loadSelected(message = ""): void {
        const pack = selectedPack();
        if (!pack) {
          showErrors(["불러올 수 있는 미니 팩이 아직 없어요. 아래에 JSON을 직접 붙여 넣거나 파일을 가져와 주세요."]);
          return;
        }
        loadPackIntoEditor(pack, message);
      }

      function adoptJsonToForm(): boolean {
        let parsed: unknown;
        try {
          parsed = JSON.parse(jsonTextarea.value);
        } catch {
          showErrors(["JSON 문법을 읽지 못했어요. 쉼표·따옴표·괄호를 확인해 주세요."]);
          setStatus("JSON을 고친 뒤 다시 ‘카드 편집’ 탭을 눌러 주세요.");
          return false;
        }
        const checked = validateCustomPack(parsed);
        if (!checked.ok || !checked.pack) {
          showErrors(checked.errors);
          setStatus(`폼으로 옮기려면 먼저 JSON 오류 ${checked.errors.length}개를 고쳐 주세요.`);
          return false;
        }
        draft = structuredClone(checked.pack);
        if (!draft.decisionCards.some((card) => card.id === currentCardId)) {
          currentCardId = draft.decisionCards[0]?.id ?? "";
        }
        renderForm();
        syncDeleteButton();
        return true;
      }

      function switchTab(next: "form" | "json"): void {
        if (next === activeTab) return;
        if (next === "json") {
          syncJsonFromDraft();
          activeTab = "json";
          clearMessages();
          applyTabUi();
          syncDeleteButton();
          return;
        }
        clearMessages();
        if (!adoptJsonToForm()) {
          syncDeleteButton();
          return;
        }
        activeTab = "form";
        applyTabUi();
        syncJsonFromDraft();
      }

      tabForm.addEventListener("click", () => switchTab("form"));
      tabJson.addEventListener("click", () => switchTab("json"));
      tabList.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return;
        event.preventDefault();
        const next = event.key === "ArrowLeft" || event.key === "Home" ? "form" : "json";
        switchTab(next);
        if (activeTab === next) (next === "form" ? tabForm : tabJson).focus();
      });
      jsonTextarea.addEventListener("input", () => {
        syncDeleteButton();
      });

      refreshBaseOptions();
      applyTabUi();

      // 첫 사용자 팩이 있으면 그것을, 없으면 첫 기본 미니 팩을 템플릿으로 불러온다.
      const firstCustom = getCustomPacks()[0];
      if (firstCustom) {
        baseSelect.value = `custom:${firstCustom.packId}`;
        loadPackIntoEditor(firstCustom, "폼에서 고치거나 JSON 탭에서 고친 뒤 ‘검증하고 저장’을 누르면 이 기기에 저장돼요.");
      } else {
        const templateSource = getBuiltInPacks().find((pack) => pack.packId === "pack-first-week") ?? getBuiltInPacks().find((pack) => pack.kind === "mini") ?? getBuiltInPacks()[0];
        baseSelect.value = `builtin:${templateSource.packId}`;
        loadPackIntoEditor(
          clonePackAsCustom(templateSource, getCustomPacks().map((pack) => pack.packId)),
          "기본 미니 팩을 복사한 템플릿이에요. 카드 편집 폼이나 JSON에서 고쳐서 나만의 팩으로 저장해 보세요.",
        );
      }

      baseSelect.addEventListener("change", () => {
        const value = baseSelect.value;
        const message = value.startsWith("builtin:")
          ? "기본 팩을 복사한 템플릿이에요. 제목·상황·선택지를 고쳐서 나만의 팩으로 저장해 보세요."
          : "선택한 사용자 팩을 불러왔어요. 고친 뒤 ‘검증하고 저장’을 눌러 주세요.";
        loadSelected(message);
      });

      const templateShortButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary btn-sm",
          onClick: () => {
            const source = getBuiltInPacks().find((pack) => pack.packId === "pack-first-week") ?? getBuiltInPacks().find((pack) => pack.kind === "mini") ?? getBuiltInPacks()[0];
            const clone = clonePackAsCustom(source, getCustomPacks().map((pack) => pack.packId));
            loadPackIntoEditor(clone, "짧은 4주 템플릿(주차별 1장)을 불러왔어요. 저장하기 전까지는 기존 팩을 바꾸지 않아요.");
          },
        },
        "짧은 4주 템플릿",
      );
      const templateLongButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary btn-sm",
          onClick: () => {
            const source = getBuiltInPacks().find((pack) => pack.packId === "core") ?? getBuiltInPacks()[0];
            const clone = clonePackAsCustom(source, getCustomPacks().map((pack) => pack.packId));
            loadPackIntoEditor(clone, "긴 4주 템플릿(주차별 4장)을 불러왔어요. 폼에서 카드를 골라 고치거나 JSON에서 편집할 수 있어요.");
          },
        },
        "긴 4주 템플릿",
      );

      const fileButton = h(
        "button",
        { type: "button", class: "btn btn-secondary btn-sm", onClick: () => fileInput.click() },
        "JSON 파일 가져오기",
      );
      fileInput.addEventListener("change", async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        clearMessages();
        if (file.size > 1_500_000) {
          showErrors(["파일이 너무 커요. 1.5MB 이하의 팩 JSON 파일을 골라 주세요."]);
          fileInput.value = "";
          return;
        }
        try {
          const text = await file.text();
          const parsed = JSON.parse(text) as unknown;
          jsonTextarea.value = text;
          activeTab = "json";
          applyTabUi();
          const checked = validateCustomPack(parsed);
          if (checked.ok && checked.pack) {
            draft = structuredClone(checked.pack);
            if (!draft.decisionCards.some((card) => card.id === currentCardId)) {
              currentCardId = draft.decisionCards[0]?.id ?? "";
            }
            renderForm();
            setStatus(`‘${file.name}’ 파일을 불러왔어요. 내용을 확인한 뒤 ‘검증하고 저장’을 눌러 주세요.`);
            showErrors([]);
          } else {
            showErrors(checked.errors);
            setStatus(`‘${file.name}’ 파일을 불러왔지만 고칠 곳이 ${checked.errors.length}개 있어요.`);
          }
          syncDeleteButton();
        } catch {
          showErrors(["JSON 파일을 읽지 못했어요. 파일이 손상되지 않았는지 확인해 주세요."]);
        }
        fileInput.value = "";
      });

      const downloadButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary btn-sm",
          onClick: () => {
            if (draft && activeTab === "form") syncJsonFromDraft();
            let filename = "scenario-pack.json";
            try {
              const parsed = JSON.parse(jsonTextarea.value) as { packId?: string };
              if (typeof parsed.packId === "string" && /^[a-z0-9-]+$/.test(parsed.packId)) filename = `${parsed.packId}.json`;
            } catch {
              // 이름을 못 정하면 기본 파일명으로 내려받는다.
            }
            downloadText(filename, jsonTextarea.value);
            setStatus(`‘${filename}’ 파일로 내려받았어요.`);
          },
        },
        "JSON 파일 내려받기",
      );

      const validateButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary btn-sm",
          onClick: () => {
            showErrors([]);
            setStatus("");
            try {
              const parsed = JSON.parse(jsonTextarea.value) as unknown;
              const checked = validateCustomPack(parsed);
              if (!checked.ok) {
                showErrors(checked.errors);
                setStatus(`고칠 곳이 ${checked.errors.length}개 있어요.`);
              } else {
                setStatus("검증을 통과했어요. 아직 저장하지 않았다면 ‘검증하고 저장’을 눌러 주세요.");
              }
            } catch {
              showErrors(["JSON 문법을 읽지 못했어요. 쉼표·따옴표·괄호를 확인해 주세요."]);
            }
          },
        },
        "검증만 해 보기",
      );
      const jsonSaveButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-primary btn-sm",
          onClick: () => {
            showErrors([]);
            setStatus("");
            let parsed: unknown;
            try {
              parsed = JSON.parse(jsonTextarea.value);
            } catch {
              showErrors(["JSON 문법을 읽지 못했어요. 쉼표·따옴표·괄호를 확인해 주세요."]);
              return;
            }
            const result = store.saveCustomPack(parsed);
            if (!result.ok || !result.pack) {
              showErrors(result.errors);
              setStatus(`저장하지 못했어요. 고칠 곳이 ${result.errors.length}개 있어요.`);
              return;
            }
            afterSaved(result.pack);
          },
        },
        "검증하고 저장",
      );

      jsonPanel.appendChild(h("div", { class: "pack-editor-actions" }, validateButton, jsonSaveButton));

      deleteButton.addEventListener("click", async () => {
        const packId = currentPackId();
        if (!packId || !getCustomPacks().some((pack) => pack.packId === packId)) return;
        const confirmed = await openConfirmDialog({
          title: "사용자 팩을 삭제할까요?",
          message: `‘${packId}’ 팩을 이 기기에서 지워요. 이 팩으로 만든 지난 운영 기록은 그대로 남아요.`,
          confirmLabel: "팩 삭제",
          cancelLabel: "취소",
          danger: true,
        });
        if (!confirmed) return;
        const result = store.deleteCustomPack(packId);
        if (!result.ok) {
          showErrors(result.errors);
          setStatus("");
          return;
        }
        refreshBaseOptions();
        const nextCustom = getCustomPacks()[0];
        if (nextCustom) {
          baseSelect.value = `custom:${nextCustom.packId}`;
          loadPackIntoEditor(nextCustom, "사용자 팩을 삭제했어요.");
        } else {
          const source = getBuiltInPacks().find((pack) => pack.packId === "pack-first-week") ?? getBuiltInPacks().find((pack) => pack.kind === "mini") ?? getBuiltInPacks()[0];
          baseSelect.value = `builtin:${source.packId}`;
          loadPackIntoEditor(clonePackAsCustom(source, []), "사용자 팩을 삭제했어요. 기본 미니 팩 템플릿을 불러왔어요.");
        }
      });

      return h(
        "div",
        { class: "pack-editor" },
        h(
          "p",
          { class: "pack-editor-lead" },
          "기본 팩을 복사해 카드 편집 폼에서 문장·선택지·효과를 고치거나, JSON을 직접 편집하거나, 다른 선생님이 만든 JSON 파일을 가져와 이 기기에 저장할 수 있어요. 저장한 팩은 이 브라우저에만 남아요.",
        ),
        h(
          "div",
          { class: "pack-editor-toolbar" },
          h("div", { class: "field pack-base-field" }, h("label", { for: "pack-base", class: "field-label" }, "편집할 팩 고르기"), baseSelect),
          h(
            "div",
            { class: "pack-template-group" },
            h("span", { class: "field-label" }, "템플릿으로 새로 시작"),
            h("div", { class: "pack-template-buttons" }, templateShortButton, templateLongButton),
          ),
          h("div", { class: "pack-editor-file-actions" }, fileButton, downloadButton, fileInput),
        ),
        tabList,
        formPanel,
        jsonPanel,
        errorsBox,
        statusBox,
        h("div", { class: "pack-editor-footer" }, deleteButton, h("div", { class: "modal-inline-actions" }, h("button", { type: "button", class: "btn btn-secondary", onClick: () => close() }, "닫기"))),
      );
    },
  });
}
