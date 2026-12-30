// 읽어 주기(TTS): 브라우저의 음성 합성만 사용한다. 외부 요청·오디오 파일 없음.

import { h } from "./dom.ts";

let activeButton: HTMLButtonElement | null = null;
let activeText = "";

export function canReadAloud(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

function resetButtons(): void {
  if (activeButton) {
    activeButton.setAttribute("aria-pressed", "false");
    const label = activeButton.querySelector(".read-aloud-label");
    if (label) label.textContent = activeButton.dataset.idleLabel ?? "읽어 주기";
  }
  activeButton = null;
  activeText = "";
}

export function stopReading(): void {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    // 음성 합성을 지원하지 않는 환경은 조용히 무시한다.
  }
  resetButtons();
}

/** 텍스트를 읽어 주는 버튼을 만든다. 지원하지 않는 브라우저에서는 null을 돌려준다. */
export function createReadAloudButton(getText: () => string, idleLabel = "읽어 주기"): HTMLButtonElement | null {
  if (!canReadAloud()) return null;
  const label = h("span", { class: "read-aloud-label" }, idleLabel);
  const button = h(
    "button",
    {
      type: "button",
      class: "btn btn-ghost btn-sm read-aloud-button",
      "aria-pressed": "false",
      "data-idle-label": idleLabel,
      onClick: () => {
        const text = getText().replace(/\s+/g, " ").trim();
        if (!text) return;
        const wasActive = activeButton === button && activeText === text;
        stopReading();
        if (wasActive) return;
        try {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = "ko-KR";
          utterance.rate = 0.95;
          utterance.onend = () => {
            if (activeButton === button) resetButtons();
          };
          utterance.onerror = () => {
            if (activeButton === button) resetButtons();
          };
          activeButton = button;
          activeText = text;
          button.setAttribute("aria-pressed", "true");
          label.textContent = "읽기 멈춤";
          window.speechSynthesis.speak(utterance);
        } catch {
          resetButtons();
        }
      },
    },
    label,
  ) as HTMLButtonElement;
  return button;
}

if (typeof window !== "undefined") {
  window.addEventListener("hashchange", stopReading);
}
