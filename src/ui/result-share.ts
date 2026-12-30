// 결과 공유 모달: 결산 결과를 JSON 파일·QR 코드 이미지·QR 문자열로 내보낸다.
// 서버·계정 없이 학생이 교사에게 직접 전달하는 용도다.

import { store } from "../app/store.ts";
import { getPackById } from "../domain/packs.ts";
import { buildSharedResult, encodeResultToken } from "../domain/result-share.ts";
import type { SharedResult } from "../domain/types.ts";
import { h } from "./dom.ts";
import { iconDownload } from "./icons.ts";
import { openModal } from "./modal.ts";

function compactDate(date: Date): string {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}

function triggerDownload(href: string, filename: string): void {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function downloadText(filename: string, text: string, type = "application/json"): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

async function buildQrDataUrl(token: string): Promise<string> {
  const qrModule = await import("qrcode");
  const toDataURL = qrModule.toDataURL ?? qrModule.default?.toDataURL;
  if (!toDataURL) throw new Error("QR 모듈을 찾지 못했습니다.");
  // 결과 토큰은 조금 길어서 점이 촘촘하지 않도록 큰 이미지로 만든다.
  return toDataURL(token, {
    width: 840,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#263a2e", light: "#fffdf8" },
  });
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** 결산 화면에서 여는 결과 공유 모달. */
export function openResultShareModal(): void {
  const state = store.getGame();
  if (!state) return;
  const result: SharedResult = buildSharedResult(state, new Date());
  const token = encodeResultToken(result);
  const pack = getPackById(result.packId);
  const date = new Date(result.date);
  const jsonFilename = `classroom-sim-result-${result.seed}-${compactDate(date)}.json`;
  const qrFilename = `classroom-sim-result-${result.seed}-${compactDate(date)}-qr.png`;

  openModal({
    title: "결과 공유",
    size: "lg",
    initialFocus: "close",
    body: (close) => {
      const status = h("p", { class: "share-status", role: "status" });
      const errorBox = h("p", { class: "form-error", role: "alert", hidden: true });
      const qrSlot = h(
        "div",
        { class: "qr-slot result-share-qr-slot" },
        h("p", { class: "qr-placeholder" }, "결과 QR 코드를 만드는 중이에요…"),
      );
      const qrImage = h("img", { class: "qr-image result-share-qr", alt: `${result.className} 결과 공유 QR 코드` });
      let qrDataUrl = "";

      const saveQrButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary",
          disabled: true,
          onClick: () => {
            if (!qrDataUrl) return;
            triggerDownload(qrDataUrl, qrFilename);
            status.textContent = `‘${qrFilename}’ QR 이미지로 저장했어요.`;
          },
        },
        iconDownload(),
        h("span", {}, "QR 이미지 저장"),
      ) as HTMLButtonElement;

      const statusNote = h(
        "p",
        { class: "field-help result-share-token-size" },
        `QR 문자열 길이 ${token.length.toLocaleString("ko-KR")}자 · 결과 파일에는 선택 로그와 주차별 지표가 담겨요.`,
      );

      const saveJsonButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-primary",
          onClick: () => {
            downloadText(jsonFilename, JSON.stringify(result, null, 2));
            status.textContent = `‘${jsonFilename}’ 결과 파일로 저장했어요. 파일을 교사에게 전달해 주세요.`;
          },
        },
        iconDownload(),
        h("span", {}, "결과 JSON 내려받기"),
      );

      const tokenInput = h("textarea", {
        id: "result-share-token",
        name: "resultShareToken",
        class: "text-input code-area result-token-area",
        rows: "3",
        readonly: true,
        spellcheck: "false",
        "aria-label": "결과 QR 문자열",
      }) as HTMLTextAreaElement;
      tokenInput.value = token;

      const copyTokenButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary",
          onClick: async () => {
            const copied = await copyText(token);
            if (copied) {
              status.textContent = "QR 문자열을 복사했어요.";
            } else {
              tokenInput.focus();
              tokenInput.select();
              status.textContent = "자동으로 복사하지 못했어요. 선택된 문자열을 직접 복사해 주세요.";
            }
          },
        },
        h("span", {}, "QR 문자열 복사"),
      );

      void buildQrDataUrl(token)
        .then((dataUrl) => {
          qrDataUrl = dataUrl;
          qrImage.src = dataUrl;
          qrImage.width = 300;
          qrImage.height = 300;
          qrSlot.replaceChildren(
            h(
              "div",
              { class: "qr-result" },
              qrImage,
              h(
                "p",
                { class: "field-help qr-caption" },
                "휴대폰 카메라로 열거나, 이미지를 저장해 교실 비교(결과 모으기)에서 불러올 수 있어요.",
              ),
            ),
          );
          saveQrButton.disabled = false;
        })
        .catch(() => {
          qrSlot.replaceChildren(
            h("p", { class: "qr-placeholder" }, "QR 코드를 만들지 못했어요. 결과 JSON 파일이나 QR 문자열을 대신 전달해 주세요."),
          );
          errorBox.textContent = "QR 코드를 만들지 못했어요.";
          errorBox.hidden = false;
        });

      return h(
        "div",
        { class: "result-share" },
        h(
          "p",
          { class: "result-share-lead" },
          h("strong", {}, `${result.className} · 시드 ${result.seed}`),
          ` · ${pack.title} · ${compactDate(date)}`,
        ),
        h(
          "p",
          { class: "share-note" },
          "서버에 보내지 않아요. 결과 파일이나 QR을 선생님 기기로 직접 전달하면 ‘교실 비교(결과 모으기)’에서 반 전체 경향을 볼 수 있어요.",
        ),
        h(
          "div",
          { class: "result-share-grid" },
          h(
            "div",
            { class: "result-share-qr-col" },
            h("h3", { class: "result-share-subtitle" }, "QR 코드로 전달"),
            qrSlot,
            h("div", { class: "result-share-actions" }, saveQrButton, copyTokenButton),
          ),
          h(
            "div",
            { class: "result-share-copy-col" },
            h("h3", { class: "result-share-subtitle" }, "파일이나 문자열로 전달"),
            h(
              "p",
              { class: "field-help" },
              "결과 JSON 파일은 여러 개를 한꺼번에 불러올 수 있어요. QR 이미지 파일은 ‘교실 비교(결과 모으기)’에서 사진으로 읽어요.",
            ),
            h(
              "div",
              { class: "result-share-actions result-share-actions-col" },
              saveJsonButton,
              h(
                "button",
                { type: "button", class: "btn btn-ghost", onClick: () => close() },
                "닫기",
              ),
            ),
            h("label", { for: "result-share-token", class: "field-label" }, "QR 문자열"),
            tokenInput,
            statusNote,
          ),
        ),
        errorBox,
        status,
      );
    },
  });
}
