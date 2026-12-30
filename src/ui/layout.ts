// 공통 머리말·바닥글·게임 메뉴 모달.

import { store } from "../app/store.ts";
import { DISCLAIMER } from "../data/content.ts";
import { getPackById, getWeekThemeForPack } from "../domain/packs.ts";
import { h } from "./dom.ts";
import { openGuideModal } from "./guide.ts";
import { brandMark, iconBook, iconInfo } from "./icons.ts";
import { confirmTwice, openModal } from "./modal.ts";
import { openSettingsModal } from "./settings.ts";

export function renderSiteHeader(variant: "home" | "game" = "home"): HTMLElement {
  const actions =
    variant === "home"
      ? [
          h(
            "button",
            { type: "button", class: "btn btn-ghost btn-sm", onClick: () => openGuideModal() },
            iconBook(),
            h("span", {}, "수업 가이드"),
          ),
          h("button", { type: "button", class: "btn btn-ghost btn-sm", onClick: () => openSettingsModal() }, "설정"),
        ]
      : [
          h(
            "button",
            { type: "button", class: "btn btn-ghost btn-sm", onClick: () => openGameMenuModal(), "aria-haspopup": "dialog" },
            "메뉴",
          ),
        ];

  return h(
    "header",
    { class: "site-header" },
    h(
      "div",
      { class: "wrap-wide header-inner" },
      h(
        "a",
        { class: "brand", href: "#/home", "aria-label": "가상 학급 경영 시뮬레이터 홈으로" },
        brandMark(),
        h("span", { class: "brand-name" }, "학급 경영 시뮬레이터"),
      ),
      h("div", { class: "header-actions" }, actions),
    ),
  );
}

export function renderSiteFooter(): HTMLElement {
  return h(
    "footer",
    { class: "site-footer" },
    h(
      "div",
      { class: "wrap-wide footer-inner" },
      h("p", { class: "footer-disclaimer" }, DISCLAIMER),
      h("p", { class: "footer-meta" }, "서버 없음 · 외부 요청 없음 · 기록은 이 기기에만"),
    ),
  );
}

function openGameMenuModal(): void {
  let nextAction: (() => void) | null = null;
  const game = store.getGame();

  const item = (label: string, onClick: () => void, extraClass = ""): HTMLButtonElement =>
    h(
      "button",
      {
        type: "button",
        class: `menu-item ${extraClass}`,
        onClick,
      },
      label,
    );

  openModal({
    title: "메뉴",
    size: "sm",
    onClose: () => {
      const action = nextAction;
      nextAction = null;
      action?.();
    },
    body: (close) => {
      const schedule = (action: () => void) => {
        nextAction = action;
        close();
      };
      return h(
        "div",
        { class: "game-menu" },
        game
          ? h(
              "p",
              { class: "game-menu-summary" },
              h("strong", {}, game.className),
              h("span", {}, `${game.week}주차 · ${getWeekThemeForPack(getPackById(game.packId), game.week)} · 시드 ${game.seed}`),
            )
          : null,
        h(
          "div",
          { class: "menu-list" },
          item("수업 운영 모드", () => schedule(() => {
            window.location.hash = "#/lesson";
          })),
          item("수업 가이드", () => schedule(() => openGuideModal())),
          item("설정", () => schedule(() => openSettingsModal())),
          item("홈으로", () => schedule(() => {
            window.location.hash = "#/home";
          })),
          item(
            "처음부터 다시 하기",
            () =>
              schedule(async () => {
                const confirmed = await confirmTwice({
                  title: "이번 학급을 처음부터 다시 시작할까요?",
                  message: "지금 진행 중인 학급의 선택과 반성 메모가 사라져요. 지난 운영 기록과 설정은 그대로 남아요.",
                  confirmLabel: "처음부터 하기",
                  secondTitle: "정말 처음부터 시작할까요?",
                  secondMessage: "지금 학급의 진행 상황은 되돌릴 수 없어요.",
                  finalLabel: "학급 다시 시작",
                });
                if (!confirmed) return;
                store.restartFromScratch();
                window.location.hash = "#/home";
              }),
            "menu-item-danger",
          ),
        ),
        h(
          "p",
          { class: "game-menu-note" },
          iconInfo(),
          h("span", {}, "이번 주 선택만 되돌리려면 결과 화면이나 금요일 반성 화면의 ‘이번 주 다시 하기’를 쓰세요."),
        ),
      );
    },
  });
}

export { DISCLAIMER };
