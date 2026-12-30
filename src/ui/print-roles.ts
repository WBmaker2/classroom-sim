// 모둠 역할 카드 4종 + 토론 질문 카드 6장 인쇄 미리보기(A4 2장).

import { PRINT_DISCLAIMER } from "../data/content.ts";
import { h } from "./dom.ts";
import { DISCUSSION_QUESTIONS } from "./guide.ts";
import { iconArrowLeft, iconPrint } from "./icons.ts";

export type RoleCard = {
  name: string;
  mission: string;
  duties: string[];
  tip: string;
};

export const ROLE_CARDS: RoleCard[] = [
  {
    name: "사회자",
    mission: "모둠의 이야기 순서를 이끌어요.",
    duties: ["오늘의 질문을 소리 내어 읽어요.", "모든 친구가 한 번씩 말할 수 있게 차례를 지켜요.", "의견이 갈리면 함께 정한 규칙을 떠올려요."],
    tip: "정답을 정하는 사람이 아니라, 이야기의 길을 여는 사람이에요.",
  },
  {
    name: "기록",
    mission: "모둠의 생각과 결정을 남겨요.",
    duties: ["친구들의 의견에서 중요한 낱말을 적어요.", "찬성과 반대 이유를 나누어 정리해요.", "발표할 내용을 한눈에 보이게 적어요."],
    tip: "빠르게 쓰기보다, 모두가 이해할 수 있게 쓰는 게 중요해요.",
  },
  {
    name: "발표",
    mission: "모둠의 생각을 교실에 전해요.",
    duties: ["기록한 내용을 읽고 핵심을 짧게 말해요.", "모둠원의 이름과 역할을 함께 소개해요.", "친구들의 질문에 모둠을 대신해 답해요."],
    tip: "혼자 말하는 사람이 아니라, 모둠의 목소리를 전하는 사람이에요.",
  },
  {
    name: "시간",
    mission: "우리 모둠의 시간을 살펴요.",
    duties: ["활동 시간과 쉬는 시간을 알려 줘요.", "아직 의견을 말하지 않은 친구에게 기회를 알려 줘요.", "마무리 1분 전에 정리할 것을 알려 줘요."],
    tip: "재촉하는 사람이 아니라, 함께 시간을 지키는 사람이에요.",
  },
];

function sheetFooter(page: number, total: number): HTMLElement {
  return h(
    "footer",
    { class: "sheet-footer" },
    h("span", {}, PRINT_DISCLAIMER),
    h("span", { class: "sheet-page" }, `${page} / ${total}`),
  );
}

function buildRoleSheet(): HTMLElement {
  return h(
    "section",
    { class: "sheet sheet-roles", "aria-label": "모둠 역할 카드 1쪽" },
    h(
      "header",
      { class: "sheet-head sheet-head-small" },
      h("p", { class: "sheet-eyebrow" }, "모둠 활동 카드 · 가상 학급 경영 시뮬레이터"),
      h("h1", { class: "sheet-title sheet-title-small" }, "모둠 역할 카드"),
      h("p", { class: "sheet-meta" }, "4인 1모둠용 · 잘라서 책상 위에 놓아요 · 역할은 활동마다 돌아가며 맡아요"),
    ),
    h(
      "div",
      { class: "role-card-grid" },
      ROLE_CARDS.map((role, index) =>
        h(
          "article",
          { class: "role-card" },
          h(
            "div",
            { class: "role-card-head" },
            h("span", { class: "role-card-num" }, String(index + 1)),
            h("div", {}, h("h2", { class: "role-card-name" }, role.name), h("p", { class: "role-card-mission" }, role.mission)),
          ),
          h("p", { class: "role-card-label" }, "이런 일을 해요"),
          h("ul", { class: "role-card-duties" }, role.duties.map((duty) => h("li", {}, duty))),
          h("p", { class: "role-card-tip" }, role.tip),
        ),
      ),
    ),
    h(
      "p",
      { class: "role-sheet-note" },
      "역할 카드는 모둠마다 한 벌씩 인쇄해 네 장을 잘라 나누어 주세요. 한 활동이 끝나면 역할을 바꿔 모두가 여러 역할을 경험할 수 있어요.",
    ),
    sheetFooter(1, 2),
  );
}

function buildQuestionSheet(): HTMLElement {
  return h(
    "section",
    { class: "sheet sheet-questions", "aria-label": "토론 질문 카드 2쪽" },
    h(
      "header",
      { class: "sheet-head sheet-head-small" },
      h("p", { class: "sheet-eyebrow" }, "모둠 토론 카드 · 가상 학급 경영 시뮬레이터"),
      h("h2", { class: "sheet-title sheet-title-small" }, "토론 질문 카드 6장"),
      h("p", { class: "sheet-meta" }, "한 장씩 잘라 모둠 토론에 활용해요 · 정답이 아니라 생각을 넓히는 질문이에요"),
    ),
    h(
      "div",
      { class: "question-card-grid" },
      DISCUSSION_QUESTIONS.map((question, index) =>
        h(
          "article",
          { class: "question-card" },
          h("span", { class: "question-card-num" }, `질문 ${index + 1}`),
          h("p", { class: "question-card-text" }, question),
          h("p", { class: "question-card-foot" }, "모둠원 모두가 한 번씩 이야기해 보세요."),
        ),
      ),
    ),
    h(
      "p",
      { class: "role-sheet-note" },
      "질문 카드는 40분 수업의 모둠 토론(30~38분)에 활용해요. 사회자가 카드를 한 장 골라 소리 내어 읽고, 기록이 친구들의 의견을 정리해요.",
    ),
    sheetFooter(2, 2),
  );
}

export function renderPrintRoles(): HTMLElement {
  const toolbar = h(
    "div",
    { class: "print-toolbar no-print" },
    h(
      "div",
      { class: "wrap-wide print-toolbar-inner" },
      h("a", { href: "#/lesson", class: "btn btn-ghost" }, iconArrowLeft(), h("span", {}, "수업 운영 모드로")),
      h(
        "div",
        { class: "print-toolbar-copy" },
        h("strong", {}, "역할·질문 카드 인쇄 미리보기"),
        h("span", {}, "A4 2장 · 1장 역할 카드 4종 / 2장 토론 질문 카드 6장 · 버튼과 안내는 인쇄물에서 빠져요"),
      ),
      h("button", { type: "button", class: "btn btn-primary btn-pulse", onClick: () => window.print() }, iconPrint(), h("span", {}, "인쇄하기")),
    ),
  );

  return h(
    "main",
    {
      id: "main",
      class: "page page-print page-print-roles",
      tabindex: "-1",
      "data-announcement": "모둠 역할 카드와 토론 질문 카드 인쇄 미리보기. A4 2장.",
    },
    toolbar,
    h("div", { class: "print-sheets" }, buildRoleSheet(), buildQuestionSheet()),
  );
}
