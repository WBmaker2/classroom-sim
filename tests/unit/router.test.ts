import { describe, expect, it } from "vitest";
import { normalizeHash, resolvePath } from "../../src/app/router.ts";
import { createGame } from "../../src/domain/content.ts";
import type { GameState } from "../../src/domain/types.ts";

function stateWith(overrides: Partial<GameState>): GameState {
  return { ...createGame(4821, "우리 반"), ...overrides };
}

describe("해시 라우터 규칙", () => {
  it("빈 해시와 알 수 없는 해시는 홈으로 정규화하고 쿼리는 경로에서 떼어 낸다", () => {
    expect(normalizeHash("")).toBe("/home");
    expect(normalizeHash("#")).toBe("/home");
    expect(normalizeHash("#/")).toBe("/home");
    expect(normalizeHash("#/class")).toBe("/class");
    expect(normalizeHash("#class")).toBe("/class");
    expect(normalizeHash("#/home?seed=4821&pack=core&name=%EC%9A%B0%EB%A6%AC+%EB%B0%98")).toBe("/home");
    expect(normalizeHash("#home?seed=1")).toBe("/home");
    expect(resolvePath("/nope", null)).toEqual({ path: "/home", redirect: true });
  });

  it("수업 운영 모드와 역할 카드 인쇄는 학급이 없어도 항상 열린다", () => {
    expect(resolvePath("/lesson", null)).toEqual({ path: "/lesson", redirect: false });
    expect(resolvePath("/print-roles", null)).toEqual({ path: "/print-roles", redirect: false });
    const finished = stateWith({ phase: "finished" });
    expect(resolvePath("/lesson", finished)).toEqual({ path: "/lesson", redirect: false });
    expect(resolvePath("/print-roles", finished)).toEqual({ path: "/print-roles", redirect: false });
  });

  it("진행 중인 학급이 없으면 홈 외 경로는 홈으로 보낸다", () => {
    expect(resolvePath("/home", null)).toEqual({ path: "/home", redirect: false });
    for (const path of ["/class", "/decision", "/result", "/week", "/ending", "/print"]) {
      expect(resolvePath(path, null)).toEqual({ path: "/home", redirect: true });
    }
  });

  it("결정 단계에서는 교실 배치도와 의사결정 화면만 허용한다", () => {
    const game = stateWith({ phase: "decision" });
    expect(resolvePath("/class", game)).toEqual({ path: "/class", redirect: false });
    expect(resolvePath("/decision", game)).toEqual({ path: "/decision", redirect: false });
    expect(resolvePath("/result", game)).toEqual({ path: "/decision", redirect: true });
    expect(resolvePath("/week", game)).toEqual({ path: "/class", redirect: true });
    expect(resolvePath("/ending", game)).toEqual({ path: "/class", redirect: true });
    expect(resolvePath("/print", game)).toEqual({ path: "/class", redirect: true });
  });

  it("결과·사건 단계에서는 결과 화면으로 모은다", () => {
    for (const phase of ["decisionResult", "event", "eventResult"] as const) {
      const game = stateWith({ phase });
      expect(resolvePath("/result", game)).toEqual({ path: "/result", redirect: false });
      expect(resolvePath("/class", game)).toEqual({ path: "/result", redirect: true });
      expect(resolvePath("/decision", game)).toEqual({ path: "/result", redirect: true });
      expect(resolvePath("/week", game)).toEqual({ path: "/result", redirect: true });
      expect(resolvePath("/home", game)).toEqual({ path: "/home", redirect: false });
    }
  });

  it("주간 반성 단계에서는 주간 반성 화면만 허용한다", () => {
    const game = stateWith({ phase: "weekSummary" });
    expect(resolvePath("/week", game)).toEqual({ path: "/week", redirect: false });
    expect(resolvePath("/result", game)).toEqual({ path: "/week", redirect: true });
    expect(resolvePath("/class", game)).toEqual({ path: "/week", redirect: true });
  });

  it("완료 뒤에는 결산과 인쇄만 허용하고, 인쇄에서 홈은 항상 열린다", () => {
    const game = stateWith({ phase: "finished" });
    expect(resolvePath("/ending", game)).toEqual({ path: "/ending", redirect: false });
    expect(resolvePath("/print", game)).toEqual({ path: "/print", redirect: false });
    expect(resolvePath("/class", game)).toEqual({ path: "/ending", redirect: true });
    expect(resolvePath("/week", game)).toEqual({ path: "/ending", redirect: true });
    expect(resolvePath("/home", game)).toEqual({ path: "/home", redirect: false });
  });
});
