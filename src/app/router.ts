// 해시 라우터. 단계와 맞지 않는 경로는 현재 단계의 정규 경로로 보내고,
// 화면 전환 뒤 #main으로 포커스를 옮기며 라이브 리전으로 알린다.

import { getDecisionCardById, getDecisionCardForWeek, getEventCardById } from "../domain/content.ts";
import type { GameState } from "../domain/types.ts";
import { announce } from "../ui/a11y.ts";
import { renderClassroom } from "../ui/classroom-view.ts";
import { renderDecision } from "../ui/decision-card.ts";
import { renderEnding } from "../ui/ending.ts";
import { renderHome } from "../ui/home.ts";
import { renderSiteFooter, renderSiteHeader } from "../ui/layout.ts";
import { renderLessonMode } from "../ui/lesson-mode.ts";
import { renderPrintCard } from "../ui/print-card.ts";
import { renderPrintRoles } from "../ui/print-roles.ts";
import { renderResult } from "../ui/result-panel.ts";
import { renderWeekSummary } from "../ui/week-summary.ts";
import { clear, mount } from "../ui/dom.ts";
import { store } from "./store.ts";

export type RoutePath = "/home" | "/class" | "/decision" | "/result" | "/week" | "/ending" | "/print" | "/lesson" | "/print-roles";

const ROUTES = new Set<string>(["/home", "/class", "/decision", "/result", "/week", "/ending", "/print", "/lesson", "/print-roles"]);

export function normalizeHash(hash: string): string {
  const cleaned = hash.replace(/^#/, "");
  const pathPart = cleaned.split("?")[0] ?? "";
  if (!pathPart || pathPart === "/") return "/home";
  return pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
}

export function resolvePath(rawPath: string, game: GameState | null): { path: RoutePath; redirect: boolean } {
  if (!ROUTES.has(rawPath)) return { path: "/home", redirect: true };
  const known = rawPath as RoutePath;
  // 수업 운영 모드와 역할 카드 인쇄는 학급 진행 여부와 상관없이 항상 열 수 있다.
  if (known === "/lesson" || known === "/print-roles") return { path: known, redirect: false };
  if (!game) {
    return known === "/home" ? { path: "/home", redirect: false } : { path: "/home", redirect: true };
  }
  if (known === "/home") return { path: "/home", redirect: false };
  switch (game.phase) {
    case "decision":
      if (known === "/class" || known === "/decision") return { path: known, redirect: false };
      if (known === "/result") return { path: "/decision", redirect: true };
      return { path: "/class", redirect: true };
    case "decisionResult":
    case "event":
    case "eventResult":
      return known === "/result" ? { path: "/result", redirect: false } : { path: "/result", redirect: true };
    case "weekSummary":
      return known === "/week" ? { path: "/week", redirect: false } : { path: "/week", redirect: true };
    case "finished":
      if (known === "/ending" || known === "/print") return { path: known, redirect: false };
      return { path: "/ending", redirect: true };
  }
}

function titleFor(path: RoutePath, game: GameState | null): string {
  const app = "가상 학급 경영 시뮬레이터";
  if (path === "/lesson") return `수업 운영 모드 · ${app}`;
  if (path === "/print-roles") return `역할·질문 카드 인쇄 · ${app}`;
  if (path === "/home" || !game) return app;
  switch (path) {
    case "/class":
      return `${game.className} 교실 배치도 · ${app}`;
    case "/decision":
      return `${getDecisionCardForWeek(game.week, 0, game.packId).title} · ${app}`;
    case "/result": {
      if (game.phase === "decisionResult" && game.lastDecision) {
        const card = getDecisionCardById(game.lastDecision.cardId, game.packId);
        return `${card?.title ?? "결정"} 결과 · ${app}`;
      }
      if (game.phase === "event" && game.currentEventId) {
        return `${getEventCardById(game.currentEventId, game.packId)?.title ?? "사건"} · ${app}`;
      }
      if (game.phase === "eventResult" && game.lastEvent) {
        return `${getEventCardById(game.lastEvent.cardId, game.packId)?.title ?? "사건"} 결과 · ${app}`;
      }
      return `결과 · ${app}`;
    }
    case "/week":
      return `${game.week}주차 돌아보기 · ${app}`;
    case "/ending":
      return `${game.className}의 4주 이야기 · ${app}`;
    case "/print":
      return `반성 카드 인쇄 · ${game.className}`;
  }
}

function renderView(path: RoutePath): HTMLElement {
  switch (path) {
    case "/home":
      return renderHome();
    case "/class":
      return renderClassroom();
    case "/decision":
      return renderDecision();
    case "/result":
      return renderResult();
    case "/week":
      return renderWeekSummary();
    case "/ending":
      return renderEnding();
    case "/print":
      return renderPrintCard();
    case "/lesson":
      return renderLessonMode();
    case "/print-roles":
      return renderPrintRoles();
  }
}

let lastPath: RoutePath | null = null;
let lastPhase: string | null = null;
let hasRendered = false;

function renderResolved(path: RoutePath): void {
  const app = document.getElementById("app");
  if (!app) return;
  const game = store.getGame();
  const view = renderView(path);
  if (path === "/print" || path === "/print-roles") {
    clear(app);
    app.appendChild(view);
  } else {
    const variant = path === "/home" || path === "/lesson" ? "home" : "game";
    mount(app, renderSiteHeader(variant), view, renderSiteFooter());
  }

  const routeChanged = lastPath !== null && lastPath !== path;
  const phaseChanged = lastPhase !== null && lastPhase !== (game?.phase ?? null);
  const movedView = !hasRendered || routeChanged || phaseChanged;

  if (hasRendered) {
    view.focus({ preventScroll: !movedView });
    if (movedView) window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }

  document.title = titleFor(path, game);
  const message = view.dataset.announcement || `${document.title}. 화면이 준비되었습니다.`;
  announce(message);

  lastPath = path;
  lastPhase = game?.phase ?? null;
  hasRendered = true;
}

export function handleRoute(): void {
  const game = store.getGame();
  const rawPath = normalizeHash(window.location.hash);
  const resolved = resolvePath(rawPath, game);
  const currentHash = window.location.hash;

  // 빈 해시도 #/home으로 정규화한다.
  if (resolved.redirect || (currentHash === "" && resolved.path === "/home")) {
    const target = `#${resolved.path}`;
    if (currentHash !== target) {
      window.location.hash = target;
      return;
    }
  }
  renderResolved(resolved.path);
}

function hasOpenModal(): boolean {
  return document.querySelector("dialog.modal[open]") !== null;
}

let started = false;

/** 라우터를 시작한다. 앱 진입점에서 한 번만 호출한다. */
export function startRouter(): void {
  if (started) return;
  started = true;
  window.addEventListener("hashchange", () => handleRoute());
  store.subscribe(() => {
    // 설정 모달 안에서 테마를 바꾸는 동안에는 뒤 화면을 다시 그리지 않는다(포커스 유지).
    if (hasOpenModal()) return;
    handleRoute();
  });
  window.addEventListener("classroom-sim:refresh", () => {
    if (hasOpenModal()) return;
    handleRoute();
  });
  handleRoute();
}
