// 접근 가능한 모달. 네이티브 <dialog>의 포커스 트랩·Esc 닫기를 쓰고,
// 바깥 클릭 닫기와 트리거로의 포커스 복귀를 보강한다.

import { focusableElements, h, qs } from "./dom.ts";
import { iconClose } from "./icons.ts";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

let modalCounter = 0;

type DialogButton = {
  label: string;
  variant?: ButtonVariant;
  onClick?: (close: () => void) => void;
  closeOnClick?: boolean;
  autofocus?: boolean;
  id?: string;
  icon?: Node;
};

export type ModalOptions = {
  title: string;
  body: Node | ((close: () => void) => Node);
  actions?: DialogButton[];
  size?: "sm" | "md" | "lg" | "xl";
  initialFocus?: "body" | "primary" | "cancel" | "close" | "none";
  onClose?: (result: boolean) => void;
};

function lockScroll(): void {
  document.documentElement.classList.add("modal-open");
}

function unlockScrollIfIdle(): void {
  if (document.querySelectorAll("dialog.modal[open]").length === 0) {
    document.documentElement.classList.remove("modal-open");
  }
}

/** Tab·Shift+Tab이 모달 안에서만 순환하도록 한다. (WCAG 2.1.2 No Keyboard Trap의 모달 예외) */
function attachFocusTrap(dialog: HTMLDialogElement): void {
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const items = focusableElements(dialog);
    if (items.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !dialog.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

function restoreFocus(previous: Element | null): void {
  if (previous instanceof HTMLElement && previous.isConnected) {
    previous.focus({ preventScroll: true });
  }
}

function makeTitleId(): string {
  modalCounter += 1;
  return `modal-title-${modalCounter}`;
}

export function openModal(options: ModalOptions): HTMLDialogElement {
  const titleId = makeTitleId();
  const previous = document.activeElement;
  const size = options.size ?? "md";
  let settledResult = false;
  let cleanedUp = false;

  const dialog = h("dialog", {
    class: "modal",
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": titleId,
    tabindex: "-1",
  }) as HTMLDialogElement;

  const finalize = (result: boolean) => {
    settledResult = result;
    if (dialog.open) dialog.close();
  };

  const closeButton = h(
    "button",
    { type: "button", class: "modal-close", "aria-label": "닫기", onClick: () => finalize(false) },
    iconClose(),
  );
  const heading = h("h2", { id: titleId, class: "modal-title" }, options.title);
  const header = h("div", { class: "modal-header" }, heading, closeButton);
  const body = h("div", { class: "modal-body" });
  const footer = h("div", { class: "modal-footer" });
  const card = h("div", { class: `modal-card modal-${size}` }, header, body, footer);
  dialog.appendChild(card);

  if (typeof options.body === "function") {
    body.appendChild(options.body(() => finalize(true)));
  } else {
    body.appendChild(options.body);
  }

  const actionButtons: HTMLButtonElement[] = [];
  for (const action of options.actions ?? []) {
    const button = h(
      "button",
      {
        type: "button",
        class: `btn btn-${action.variant ?? "secondary"}`,
        id: action.id,
        "data-autofocus": action.autofocus ? "true" : undefined,
        onClick: () => {
          action.onClick?.(() => finalize(true));
          if (action.closeOnClick !== false) finalize(true);
        },
      },
      action.icon,
      h("span", {}, action.label),
    ) as HTMLButtonElement;
    actionButtons.push(button);
    footer.appendChild(button);
  }
  if (actionButtons.length === 0) footer.hidden = true;

  attachFocusTrap(dialog);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    finalize(false);
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) finalize(false);
  });
  dialog.addEventListener(
    "close",
    () => {
      if (cleanedUp) return;
      cleanedUp = true;
      dialog.remove();
      unlockScrollIfIdle();
      restoreFocus(previous);
      options.onClose?.(settledResult);
    },
    { once: true },
  );

  document.body.appendChild(dialog);
  dialog.showModal();
  dialog.scrollTop = 0;
  lockScroll();

  const mode = options.initialFocus ?? "body";
  const cancelButton = qs<HTMLButtonElement>(footer, ".btn-cancel");
  const primaryButton = qs<HTMLButtonElement>(footer, ".btn-primary, .btn-danger");
  const autofocusTarget = qs<HTMLElement>(dialog, "[data-autofocus]");
  let target: HTMLElement | null = null;
  if (autofocusTarget) target = autofocusTarget;
  else if (mode === "cancel") target = cancelButton ?? actionButtons[0] ?? closeButton;
  else if (mode === "primary") target = primaryButton ?? actionButtons[0] ?? closeButton;
  else if (mode === "close") target = closeButton;
  else if (mode === "none") target = null;
  else target = focusableElements(body)[0] ?? primaryButton ?? actionButtons[0] ?? closeButton;
  (target ?? dialog).focus();

  return dialog;
}

export type ConfirmOptions = {
  title: string;
  message: string;
  detail?: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
};

/** 확인/취소 모달. 확인을 누르면 true, 취소·Esc·바깥 클릭이면 false. */
export function openConfirmDialog(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const titleId = makeTitleId();
    const previous = document.activeElement;
    let result = false;
    let resolved = false;

    const dialog = h("dialog", {
      class: "modal modal-confirm",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": titleId,
      "aria-describedby": `${titleId}-desc`,
      tabindex: "-1",
    }) as HTMLDialogElement;
    const closeButton = h("button", { type: "button", class: "modal-close", "aria-label": "닫기" }, iconClose());
    const heading = h("h2", { id: titleId, class: "modal-title" }, options.title);
    const message = h("p", { id: `${titleId}-desc`, class: "confirm-message" }, options.message);
    const detail = options.detail ? h("p", { class: "confirm-detail" }, options.detail) : null;
    const body = h("div", { class: "modal-body" }, message, detail);
    const cancelButton = h("button", { type: "button", class: "btn btn-secondary btn-cancel" }, options.cancelLabel ?? "취소");
    const confirmButton = h(
      "button",
      { type: "button", class: `btn ${options.danger ? "btn-danger" : "btn-primary"}` },
      options.confirmLabel,
    );
    const footer = h("div", { class: "modal-footer" }, cancelButton, confirmButton);
    const card = h(
      "div",
      { class: "modal-card modal-sm" },
      h("div", { class: "modal-header" }, heading, closeButton),
      body,
      footer,
    );
    dialog.appendChild(card);

    const finalize = (value: boolean) => {
      result = value;
      if (dialog.open) dialog.close();
    };

    attachFocusTrap(dialog);
    cancelButton.addEventListener("click", () => finalize(false));
    closeButton.addEventListener("click", () => finalize(false));
    confirmButton.addEventListener("click", () => finalize(true));
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      finalize(false);
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) finalize(false);
    });
    dialog.addEventListener(
      "close",
      () => {
        dialog.remove();
        unlockScrollIfIdle();
        restoreFocus(previous);
        if (!resolved) {
          resolved = true;
          resolve(result);
        }
      },
      { once: true },
    );

    document.body.appendChild(dialog);
    dialog.showModal();
    lockScroll();
    cancelButton.focus();
  });
}

type TwiceOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  secondTitle: string;
  secondMessage: string;
  finalLabel: string;
};

/** 되돌릴 수 없는 작업은 확인 모달을 두 번 거친다. */
export async function confirmTwice(options: TwiceOptions): Promise<boolean> {
  const first = await openConfirmDialog({
    title: options.title,
    message: options.message,
    confirmLabel: options.confirmLabel ?? "계속하기",
    cancelLabel: "취소",
  });
  if (!first) return false;
  return openConfirmDialog({
    title: options.secondTitle,
    message: options.secondMessage,
    confirmLabel: options.finalLabel,
    cancelLabel: "취소",
    danger: true,
  });
}
