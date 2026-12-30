// 홈 화면: 새 학급 시작, 이어서 하기, 지난 운영, 수업 가이드·설정.

import { store } from "../app/store.ts";
import { METRIC_KEYS, METRIC_LABEL } from "../domain/metrics.ts";
import type { GameState } from "../domain/types.ts";
import { h } from "./dom.ts";
import { iconArrowRight, iconRefresh, threadWeave } from "./icons.ts";
import { openConfirmDialog } from "./modal.ts";
import { renderRunsSection } from "./records.ts";

function continueTarget(game: GameState): { href: string; label: string; where: string } {
  switch (game.phase) {
    case "decision":
      return { href: "#/class", label: `이어서 하기 · ${game.week}주차`, where: `${game.week}주차 월요일 결정을 기다리고 있어요` };
    case "decisionResult":
    case "event":
    case "eventResult":
      return { href: "#/result", label: `이어서 하기 · ${game.week}주차`, where: `${game.week}주차 사건을 이어서 진행해요` };
    case "weekSummary":
      return { href: "#/week", label: `이어서 하기 · ${game.week}주차`, where: `${game.week}주차 금요일 반성을 기다리고 있어요` };
    case "finished":
      return { href: "#/ending", label: "4주 결산 다시 보기", where: "4주 운영을 마쳤어요" };
  }
}

export function renderHome(): HTMLElement {
  const active = store.getGame();
  const target = active ? continueTarget(active) : null;

  const aliasInput = h("input", {
    id: "class-name",
    name: "className",
    type: "text",
    class: "text-input",
    maxlength: "12",
    value: "우리 반",
    autocomplete: "off",
    spellcheck: "false",
    placeholder: "우리 반",
    "aria-describedby": "class-name-help",
  }) as HTMLInputElement;

  const seedInput = h("input", {
    id: "seed",
    name: "seed",
    type: "number",
    class: "text-input seed-input",
    min: "0",
    max: "999999",
    step: "1",
    inputmode: "numeric",
    value: "4821",
    "aria-describedby": "seed-help",
  }) as HTMLInputElement;

  const formError = h("p", { class: "form-error", role: "alert", hidden: true });
  const randomButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-secondary seed-button",
      onClick: () => {
        seedInput.value = String(Math.floor(Math.random() * 1_000_000));
        formError.hidden = true;
      },
    },
    iconRefresh(),
    h("span", {}, "새 시드"),
  );

  const startButton = h(
    "button",
    { type: "submit", class: "btn btn-primary btn-lg btn-pulse btn-full" },
    h("span", {}, "새 학급 시작"),
    iconArrowRight(),
  );

  const form = h(
    "form",
    {
      class: "start-card",
      novalidate: true,
      onSubmit: async (event: Event) => {
        event.preventDefault();
        formError.hidden = true;
        const rawSeed = seedInput.value.trim();
        const seed = Number(rawSeed);
        if (rawSeed === "" || !Number.isInteger(seed) || seed < 0 || seed > 999999) {
          formError.textContent = "시드는 0에서 999999 사이의 정수를 입력해 주세요.";
          formError.hidden = false;
          seedInput.focus();
          return;
        }
        const current = store.getGame();
        if (current && current.phase !== "finished") {
          const confirmed = await openConfirmDialog({
            title: "진행 중인 학급이 있어요",
            message: `‘${current.className}’의 진행 상황이 사라지고 새 학급을 시작해요. 지난 운영 기록은 그대로 남아요.`,
            confirmLabel: "새 학급 시작",
            cancelLabel: "취소",
            danger: true,
          });
          if (!confirmed) return;
        }
        store.startNewGame(seed, aliasInput.value);
        window.location.hash = "#/class";
      },
    },
    h(
      "div",
      { class: "start-card-head" },
      h("p", { class: "eyebrow" }, "새 학급 만들기"),
      h("h2", { class: "start-card-title" }, "오늘부터 4주, 우리 반을 맡아 주세요"),
    ),
    active && target
      ? h(
          "div",
          { class: "continue-box" },
          h(
            "div",
            { class: "continue-copy" },
            h("span", { class: "eyebrow" }, "진행 중인 학급"),
            h("strong", {}, active.className),
            h("span", { class: "continue-where" }, `${target.where} · 시드 ${active.seed}`),
          ),
          h(
            "a",
            { class: "btn btn-primary btn-pulse", href: target.href },
            h("span", {}, target.label),
            iconArrowRight(),
          ),
        )
      : null,
    h(
      "div",
      { class: "field" },
      h("label", { for: "class-name", class: "field-label" }, "가상 학급 별칭"),
      aliasInput,
      h("p", { id: "class-name-help", class: "field-help" }, "실제 학급 이름은 적지 마세요. 비워 두면 ‘우리 반’으로 시작해요."),
    ),
    h(
      "div",
      { class: "field" },
      h("label", { for: "seed", class: "field-label" }, "시드"),
      h("div", { class: "seed-row" }, seedInput, randomButton),
      h("p", { id: "seed-help", class: "field-help" }, "같은 시드면 같은 학생과 사건 순서로 시작해요. 친구와 같은 시드로 비교해 보세요."),
    ),
    formError,
    startButton,
    h(
      "p",
      { class: "start-note" },
      "가상의 학생 8명이 등장하며, 실제 학생 정보는 받지 않아요. 선택과 메모는 이 브라우저에만 저장됩니다.",
    ),
  );

  const hero = h(
    "section",
    { class: "hero wrap", "aria-labelledby": "home-title" },
    h(
      "div",
      { class: "hero-copy" },
      h("p", { class: "eyebrow" }, "사회 · 도덕 · 학급회의 수업용 시뮬레이션"),
      h("h1", { id: "home-title", class: "hero-title" }, "가상 학급", h("br"), h("em", {}, "경영 시뮬레이터")),
      h(
        "p",
        { class: "hero-lead" },
        "내가 담임이라면, 우리 반을 어떻게 만들어 갈까요?",
        h("span", {}, "4주(20일) 동안 자리·모둠·규칙·갈등·행사를 결정하고, 8명의 가상 학생과 네 가지 지표가 어떻게 변하는지 지켜보세요."),
      ),
      h(
        "ul",
        { class: "hero-metrics", "aria-label": "네 가지 지표" },
        METRIC_KEYS.map((key) =>
          h("li", { class: `hero-metric metric-${key}` }, h("span", { class: "hero-metric-thread", "aria-hidden": "true" }), METRIC_LABEL[key]),
        ),
      ),
      h(
        "ul",
        { class: "hero-facts" },
        h("li", {}, "가상 학생 8명"),
        h("li", {}, "결정 16장 · 사건 8장"),
        h("li", {}, "서버 없음 · 기록은 기기에만"),
      ),
      h("p", { class: "hero-badge" }, h("span", { class: "hero-badge-dot", "aria-hidden": "true" }), "가상의 학생 8명 · 실제 학생 정보 없음 · 정답이나 단일 점수 없음"),
      threadWeave("thread-weave hero-threads"),
    ),
    h("div", { class: "hero-panel" }, form),
  );

  const rhythm = h(
    "section",
    { class: "rhythm wrap", "aria-label": "한 주의 흐름" },
    h(
      "ol",
      { class: "rhythm-list" },
      [
        { step: "월요일", title: "의사결정 카드", detail: "상황을 읽고 예상 한 줄을 적은 뒤 하나를 골라요." },
        { step: "화~목요일", title: "사건 카드 2장", detail: "그 주의 선택에 따라 장면과 결과가 조금씩 달라져요." },
        { step: "금요일", title: "주간 반성", detail: "지표 변화와 학생 반응을 보고 성찰을 남겨요." },
      ].map((item, index) =>
        h(
          "li",
          { class: "rhythm-item" },
          h("span", { class: "rhythm-num", "aria-hidden": "true" }, String(index + 1).padStart(2, "0")),
          h("div", {}, h("span", { class: "rhythm-step" }, item.step), h("strong", {}, item.title), h("p", {}, item.detail)),
        ),
      ),
    ),
  );

  return h("main", { id: "main", class: "page home", tabindex: "-1" }, hero, rhythm, renderRunsSection());
}
