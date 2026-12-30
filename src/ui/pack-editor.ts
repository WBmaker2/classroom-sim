// 교사용 카드 편집·가져오기: 미니 팩 JSON을 편집·검증·저장하고 파일로 주고받는다.

import { store } from "../app/store.ts";
import { getBuiltInPacks, getCustomPacks, validateCustomPack } from "../domain/packs.ts";
import type { ContentPack } from "../domain/types.ts";
import { h } from "./dom.ts";
import { iconTrash } from "./icons.ts";
import { openConfirmDialog, openModal } from "./modal.ts";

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

function makeTemplate(source: ContentPack, existingCustomIds: Set<string>): ContentPack {
  const clone = structuredClone(source);
  const baseSuffix = source.packId.replace(/^(pack|custom)-/, "") || "my-pack";
  let candidate = `custom-${baseSuffix}`;
  let counter = 2;
  while (existingCustomIds.has(candidate)) {
    candidate = `custom-${baseSuffix}-${counter}`;
    counter += 1;
  }
  clone.packId = candidate;
  clone.kind = "mini";
  clone.title = `${source.title.slice(0, 18)} (사본)`.slice(0, 30);
  clone.description = source.description
    ? `${source.description.slice(0, 130)} (교사용 편집본)`
    : "교사가 직접 편집한 미니 시나리오 팩이에요.";
  return clone;
}

export function openPackEditor(): void {
  let textarea!: HTMLTextAreaElement;
  let baseSelect!: HTMLSelectElement;
  let errorsBox!: HTMLElement;
  let statusBox!: HTMLElement;
  let fileInput!: HTMLInputElement;
  let deleteButton!: HTMLButtonElement;

  const loadPack = (pack: ContentPack, message = ""): void => {
    textarea.value = JSON.stringify(pack, null, 2);
    errorsBox.hidden = true;
    errorsBox.replaceChildren();
    statusBox.textContent = message;
    syncDeleteButton(pack.packId);
  };

  const syncDeleteButton = (packId: string): void => {
    deleteButton.hidden = !getCustomPacks().some((pack) => pack.packId === packId);
  };

  const refreshBaseOptions = (selectValue?: string): void => {
    const custom = getCustomPacks();
    const builtins = getBuiltInPacks().filter((pack) => pack.kind === "mini");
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
      ...(builtins.length > 0
        ? [
            h(
              "optgroup",
              { label: "기본 시나리오 팩 복제" },
              builtins.map((pack) => h("option", { value: `builtin:${pack.packId}` }, `${pack.title} · ${pack.packId}`)),
            ),
          ]
        : []),
    );
    if (selectValue) baseSelect.value = selectValue;
    if (!baseSelect.value && baseSelect.options.length > 0) baseSelect.selectedIndex = 0;
  };

  const selectedPack = (): ContentPack | null => {
    const value = baseSelect.value;
    if (value.startsWith("custom:")) {
      return getCustomPacks().find((pack) => pack.packId === value.slice("custom:".length)) ?? null;
    }
    if (value.startsWith("builtin:")) {
      const source = getBuiltInPacks().find((pack) => pack.packId === value.slice("builtin:".length));
      return source ? makeTemplate(source, new Set(getCustomPacks().map((pack) => pack.packId))) : null;
    }
    return null;
  };

  const loadSelected = (message = ""): void => {
    const pack = selectedPack();
    if (!pack) {
      errorsBox.hidden = false;
      errorsBox.replaceChildren(h("li", {}, "불러올 수 있는 미니 팩이 아직 없어요. 아래에 JSON을 직접 붙여 넣거나 파일을 가져와 주세요."));
      return;
    }
    loadPack(pack, message);
  };

  const saveCurrent = (storeErrors: string[]): void => {
    errorsBox.replaceChildren();
    if (storeErrors.length > 0) {
      errorsBox.hidden = false;
      errorsBox.replaceChildren(...storeErrors.map((message) => h("li", {}, message)));
      baseSelect.focus();
      return;
    }
    // 저장된 팩의 정규화된 JSON을 다시 불러온다.
    try {
      const parsed = JSON.parse(textarea.value) as { packId?: string };
      if (parsed.packId) {
        refreshBaseOptions(`custom:${parsed.packId}`);
        const saved = getCustomPacks().find((pack) => pack.packId === parsed.packId);
        if (saved) loadPack(saved, "사용자 팩을 저장했어요. 홈의 시나리오 팩 목록에서 고를 수 있어요.");
      }
    } catch {
      loadSelected("사용자 팩을 저장했어요.");
    }
  };

  openModal({
    title: "교사용 팩 편집",
    size: "xl",
    initialFocus: "body",
    onClose: () => {
      // 편집 중 저장한 팩이 홈의 팩 목록에 바로 보이도록 모달이 닫힌 뒤 화면을 새로 그린다.
      window.dispatchEvent(new Event("classroom-sim:refresh"));
    },
    body: (close) => {
      baseSelect = h("select", { id: "pack-base", class: "text-input select-input" }) as HTMLSelectElement;
      textarea = h("textarea", {
        id: "pack-json",
        class: "text-input code-area",
        rows: "16",
        spellcheck: "false",
        autocomplete: "off",
        "aria-describedby": "pack-json-help",
      }) as HTMLTextAreaElement;
      errorsBox = h("ul", { class: "pack-errors", role: "alert", hidden: true });
      statusBox = h("p", { class: "pack-status", role: "status" });
      fileInput = h("input", { type: "file", accept: "application/json,.json", class: "sr-only", id: "pack-file", "aria-label": "팩 JSON 파일 선택" }) as HTMLInputElement;
      deleteButton = h(
        "button",
        { type: "button", class: "btn btn-ghost btn-text-danger", hidden: true },
        iconTrash(),
        h("span", {}, "이 사용자 팩 삭제"),
      ) as HTMLButtonElement;

      refreshBaseOptions();
      // 첫 사용자 팩이 있으면 그것을, 없으면 첫 기본 미니 팩을 불러온다.
      const firstCustom = getCustomPacks()[0];
      if (firstCustom) {
        baseSelect.value = `custom:${firstCustom.packId}`;
        loadPack(firstCustom, "JSON을 고치고 ‘검증하고 저장’을 누르면 이 기기에 저장돼요.");
      } else if (baseSelect.options.length > 0) {
        loadSelected("기본 미니 팩을 복사한 템플릿이에요. 제목·상황·선택지를 고쳐서 나만의 팩으로 저장해 보세요.");
      } else {
        textarea.value = "";
      }

      baseSelect.addEventListener("change", () => loadSelected("선택한 팩을 불러왔어요. JSON을 고친 뒤 ‘검증하고 저장’을 눌러 주세요."));

      const fileButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary btn-sm",
          onClick: () => fileInput.click(),
        },
        "JSON 파일 가져오기",
      );
      fileInput.addEventListener("change", async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        errorsBox.hidden = true;
        statusBox.textContent = "";
        if (file.size > 1_500_000) {
          errorsBox.hidden = false;
          errorsBox.replaceChildren(h("li", {}, "파일이 너무 커요. 1.5MB 이하의 팩 JSON 파일을 골라 주세요."));
          fileInput.value = "";
          return;
        }
        try {
          const text = await file.text();
          JSON.parse(text);
          textarea.value = text;
          statusBox.textContent = `‘${file.name}’ 파일을 불러왔어요. 내용을 확인한 뒤 ‘검증하고 저장’을 눌러 주세요.`;
          try {
            const parsed = JSON.parse(text) as { packId?: string };
            if (parsed.packId) {
              syncDeleteButton(parsed.packId);
              if (getCustomPacks().some((pack) => `custom:${pack.packId}` === `custom:${parsed.packId}`)) {
                baseSelect.value = `custom:${parsed.packId}`;
              }
            }
          } catch {
            // 위에서 이미 JSON.parse를 확인했다.
          }
        } catch {
          errorsBox.hidden = false;
          errorsBox.replaceChildren(h("li", {}, "JSON 파일을 읽지 못했어요. 파일이 손상되지 않았는지 확인해 주세요."));
        }
        fileInput.value = "";
      });

      const downloadButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary btn-sm",
          onClick: () => {
            let filename = "scenario-pack.json";
            try {
              const parsed = JSON.parse(textarea.value) as { packId?: string };
              if (typeof parsed.packId === "string" && /^[a-z0-9-]+$/.test(parsed.packId)) filename = `${parsed.packId}.json`;
            } catch {
              // 이름을 못 정하면 기본 파일명으로 내려받는다.
            }
            downloadText(filename, textarea.value);
            statusBox.textContent = `‘${filename}’ 파일로 내려받았어요.`;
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
            errorsBox.hidden = true;
            statusBox.textContent = "";
            errorsBox.replaceChildren();
            try {
              const parsed = JSON.parse(textarea.value) as unknown;
              const checked = validateCustomPack(parsed);
              if (!checked.ok) {
                errorsBox.hidden = false;
                errorsBox.replaceChildren(...checked.errors.slice(0, 30).map((message) => h("li", {}, message)));
                statusBox.textContent = `고칠 곳이 ${checked.errors.length}개 있어요.`;
              } else {
                statusBox.textContent = "검증을 통과했어요. 아직 저장하지 않았다면 ‘검증하고 저장’을 눌러 주세요.";
              }
            } catch {
              errorsBox.hidden = false;
              errorsBox.replaceChildren(h("li", {}, "JSON 문법을 읽지 못했어요. 쉼표·따옴표·괄호를 확인해 주세요."));
            }
          },
        },
        "검증만 해 보기",
      );

      const saveButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-primary btn-sm",
          onClick: () => {
            errorsBox.hidden = true;
            statusBox.textContent = "";
            errorsBox.replaceChildren();
            let parsed: unknown;
            try {
              parsed = JSON.parse(textarea.value);
            } catch {
              errorsBox.hidden = false;
              errorsBox.replaceChildren(h("li", {}, "JSON 문법을 읽지 못했어요. 쉼표·따옴표·괄호를 확인해 주세요."));
              return;
            }
            const result = store.saveCustomPack(parsed);
            if (!result.ok || !result.pack) {
              errorsBox.hidden = false;
              errorsBox.replaceChildren(...result.errors.slice(0, 30).map((message) => h("li", {}, message)));
              statusBox.textContent = `저장하지 못했어요. 고칠 곳이 ${result.errors.length}개 있어요.`;
              return;
            }
            saveCurrent([]);
          },
        },
        "검증하고 저장",
      );

      deleteButton.addEventListener("click", async () => {
        let packId = "";
        try {
          packId = String((JSON.parse(textarea.value) as { packId?: unknown }).packId ?? "");
        } catch {
          packId = "";
        }
        if (!packId) return;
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
          errorsBox.hidden = false;
          errorsBox.replaceChildren(...result.errors.map((message) => h("li", {}, message)));
          statusBox.textContent = "";
          return;
        }
        refreshBaseOptions();
        loadSelected("사용자 팩을 삭제했어요.");
      });

      const linkToGuide = h(
        "p",
        { class: "pack-editor-help", id: "pack-json-help" },
        "JSON은 시나리오 팩과 같은 형식이에요. kind는 \"mini\", packId는 custom-으로 시작해야 하고, 주차별 의사결정 카드 1~4장과 사건 카드 2장이 필요해요. 자세한 규칙은 docs/improvement-plan.md를 참고하세요.",
      );

      return h(
        "div",
        { class: "pack-editor" },
        h("p", { class: "pack-editor-lead" }, "기본 시나리오 팩을 복사해 문장과 선택지를 고치거나, 다른 선생님이 만든 JSON 파일을 가져와 이 기기에 저장할 수 있어요. 저장한 팩은 이 브라우저에만 남아요."),
        h(
          "div",
          { class: "pack-editor-toolbar" },
          h(
            "div",
            { class: "field pack-base-field" },
            h("label", { for: "pack-base", class: "field-label" }, "편집할 팩 고르기"),
            baseSelect,
          ),
          h("div", { class: "pack-editor-file-actions" }, fileButton, downloadButton, fileInput),
        ),
        h("label", { for: "pack-json", class: "field-label" }, "팩 JSON"),
        textarea,
        linkToGuide,
        errorsBox,
        statusBox,
        h("div", { class: "pack-editor-actions" }, validateButton, saveButton, deleteButton),
        h("div", { class: "modal-inline-actions" }, h("button", { type: "button", class: "btn btn-secondary", onClick: () => close() }, "닫기")),
      );
    },
  });
}
