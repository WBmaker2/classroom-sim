import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const STATE_KEY = "classroom-sim:v1:state";
const RUNS_KEY = "classroom-sim:v1:runs";

async function expectNoAxeViolations(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
  expect(summary, `${label} 화면 axe 위반`).toEqual([]);
}

async function startClass(page: Page, options: { name?: string; seed?: string } = {}): Promise<void> {
  await page.goto("/#/home");
  await page.getByLabel("가상 학급 별칭").fill(options.name ?? "우리 반");
  await page.getByLabel("시드").fill(options.seed ?? "4821");
  await page.getByRole("button", { name: "새 학급 시작" }).click();
  await expect(page).toHaveURL(/#\/class/);
  await expect(page.locator(".classroom-svg .desk")).toHaveCount(8);
}

async function chooseDecision(page: Page, optionIndex = 0, prediction = ""): Promise<void> {
  await expect(page).toHaveURL(/#\/decision/);
  await page.locator('input[name="decision-option"]').nth(optionIndex).check();
  if (prediction) await page.locator("#prediction").fill(prediction);
  await page.getByRole("button", { name: "이 선택을 한다" }).click();
  await expect(page).toHaveURL(/#\/result/);
  await expect(page.locator(".result-card, .event-card").first()).toBeVisible();
}

async function finishEvents(page: Page): Promise<void> {
  for (let guard = 0; guard < 10; guard += 1) {
    if (await page.locator(".page-week").count()) return;
    if (await page.locator(".event-card").count()) {
      if (await page.locator(".event-observe").count()) {
        await page.getByRole("button", { name: "이 장면의 결과 보기" }).click();
      } else {
        await page.locator('input[name="event-option"]').first().check();
        await page.getByRole("button", { name: "이렇게 하겠다" }).click();
      }
      await expect(page.locator(".result-card").first()).toBeVisible();
      continue;
    }
    if (await page.locator(".result-card").count()) {
      await page.locator(".result-actions .btn-primary").first().click();
      await expect(page.locator(".event-card, .page-week").first()).toBeVisible();
    }
  }
  throw new Error("사건 흐름이 끝나지 않았습니다.");
}

async function completeWeek(page: Page, memo = ""): Promise<void> {
  await expect(page.locator(".page-week")).toBeVisible();
  if (memo) await page.locator('input[name="weekMemo"]').fill(memo);
  await page.locator('.reflection-form button[type="submit"]').click();
  await expect(page.locator(".page-class, .page-ending").first()).toBeVisible();
}

async function playWeek(page: Page, optionIndex = 0, memo = ""): Promise<void> {
  await expect(page.locator(".page-class")).toBeVisible();
  await page.getByRole("link", { name: "오늘의 결정 보러 가기" }).click();
  await chooseDecision(page, optionIndex);
  await page.locator(".result-actions .btn-primary").first().click();
  await expect(page.locator(".event-card, .page-week").first()).toBeVisible();
  await finishEvents(page);
  await completeWeek(page, memo);
}

async function finishFourWeeks(page: Page): Promise<void> {
  await startClass(page, { name: "햇살 반", seed: "4821" });
  for (let week = 1; week <= 4; week += 1) {
    await playWeek(page, (week - 1) % 3, `${week}주차 메모`);
  }
  await expect(page).toHaveURL(/#\/ending/);
  await expect(page.locator(".page-ending")).toBeVisible();
}

function tabUntil(page: Page, matcher: (active: { tag: string; text: string; type: string; name: string }) => boolean): Promise<{ tag: string; text: string; type: string; name: string }> {
  return (async () => {
    for (let i = 0; i < 80; i += 1) {
      await page.keyboard.press("Tab");
      const active = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return {
          tag: el?.tagName ?? "",
          text: (el?.getAttribute("aria-label") || el?.textContent || "").replace(/\s+/g, " ").trim(),
          type: el instanceof HTMLInputElement ? el.type : "",
          name: el instanceof HTMLInputElement ? el.name : "",
        };
      });
      if (matcher(active)) return active;
    }
    throw new Error("키보드로 원하는 요소에 도달하지 못했습니다.");
  })();
}

test.describe("가상 학급 경영 시뮬레이터", () => {
  test("홈 → 새 학급 → 배치도 8명 → 1주차 결정 → 결과 패널", async ({ page }) => {
    await startClass(page, { name: "햇살 반", seed: "1234" });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("햇살 반 교실 배치도");
    await expect(page.locator(".classroom-svg .desk")).toHaveCount(8);
    await expect(page.locator(".student-list .student-list-item")).toHaveCount(8);

    const firstName = (await page.locator(".classroom-svg .desk .desk-name").first().textContent())!.trim();
    await page.locator(".desk-hit").first().click();
    const card = page.locator("#student-card-title");
    await expect(card).toHaveText(firstName);
    await expect(page.locator(".student-card")).toContainText("관찰 메모");
    await expect(page.locator(".student-card")).toContainText("이번 주 변화");

    await page.getByRole("link", { name: "오늘의 결정 보러 가기" }).click();
    await expect(page).toHaveURL(/#\/decision/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("첫 자리 배치");
    await page.locator('input[name="decision-option"]').first().check();
    await page.locator("#prediction").fill("공정은 오르고 안전은 조금 내려갈 것 같아요");
    await page.getByRole("button", { name: "이 선택을 한다" }).click();

    await expect(page).toHaveURL(/#\/result/);
    await expect(page.locator(".result-metrics .result-metric")).toHaveCount(4);
    await expect(page.locator(".result-change-text").first()).toContainText("올랐어요");
    await expect(page.locator(".prediction-recall")).toContainText("공정은 오르고 안전은 조금 내려갈 것 같아요");
    expect(await page.locator(".reaction-list .reaction").count()).toBeGreaterThanOrEqual(2);
    expect(await page.locator(".reaction-list .reaction").count()).toBeLessThanOrEqual(3);
    expect(await page.locator(".reason-list li").count()).toBeGreaterThanOrEqual(2);
    expect(await page.locator(".reason-list li").count()).toBeLessThanOrEqual(3);
  });

  test("사건 결과 → 주간 반성 → 2주차 진입, 새로고침 복원", async ({ page }) => {
    await startClass(page);
    await page.getByRole("link", { name: "오늘의 결정 보러 가기" }).click();
    await chooseDecision(page, 0, "예상 한 줄");
    await page.getByRole("button", { name: "화요일 사건 보기" }).click();
    await expect(page.locator(".flow-progress")).toContainText("사건 1 / 2");
    await expect(page.locator(".event-card, .event-observe").first()).toBeVisible();
    await finishEvents(page);
    await expect(page.locator(".page-week")).toBeVisible();
    await page.getByRole("checkbox", { name: "공정을 우선함" }).check();
    await page.locator('input[name="weekMemo"]').fill("다음 주에는 조용한 친구에게도 먼저 물어보자");
    await page.locator('.reflection-form button[type="submit"]').click();

    await expect(page).toHaveURL(/#\/class/);
    await expect(page.locator(".class-topbar")).toContainText("2주차");
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "null"), STATE_KEY);
    expect(saved.week).toBe(2);
    expect(saved.reflections[0].memo).toBe("다음 주에는 조용한 친구에게도 먼저 물어보자");

    await page.reload();
    await expect(page.locator(".class-topbar")).toContainText("2주차");
    await expect(page.locator(".classroom-svg .desk")).toHaveCount(8);
  });

  test("이번 주 다시 하기 → 2주차 시작 상태 복원, 다른 선택은 다른 결과", async ({ page }) => {
    await startClass(page);
    await playWeek(page, 0);
    await expect(page).toHaveURL(/#\/class/);
    await page.getByRole("link", { name: "오늘의 결정 보러 가기" }).click();
    await chooseDecision(page, 0);
    const firstMetrics = await page.locator(".result-change-text").allTextContents();

    await page.getByRole("button", { name: "이번 주 다시 하기" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "이번 주 다시 하기" }).click();
    await expect(page).toHaveURL(/#\/decision/);
    await expect(page.locator('input[name="decision-option"]:checked')).toHaveCount(0);

    await page.locator('input[name="decision-option"]').nth(1).check();
    await page.getByRole("button", { name: "이 선택을 한다" }).click();
    await expect(page).toHaveURL(/#\/result/);
    const secondMetrics = await page.locator(".result-change-text").allTextContents();
    expect(secondMetrics).not.toEqual(firstMetrics);

    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "null"), STATE_KEY);
    expect(saved.week).toBe(2);
    expect(saved.reflections).toHaveLength(1);
    expect(saved.history).toHaveLength(1);
  });

  test("4주 진행 → 최종 결산에 4지표·라인 차트·수치 표·이야기·성찰 질문", async ({ page }) => {
    test.setTimeout(180_000);
    await finishFourWeeks(page);
    await expect(page.locator(".final-metric")).toHaveCount(4);
    await expect(page.getByRole("img", { name: /주차별 지표 변화 라인 차트/ })).toBeVisible();
    await expect(page.locator(".ending-table tbody tr")).toHaveCount(4);
    await expect(page.locator(".story-text")).not.toBeEmpty();
    const story = (await page.locator(".story-text").textContent()) ?? "";
    for (const banned of ["패배", "실패", "문제아", "왕따"]) expect(story).not.toContain(banned);
    await expect(page.locator(".student-quote")).toHaveCount(8);
    await expect(page.locator(".final-reflection-item")).toHaveCount(3);
    await expect(page.getByRole("link", { name: "반성 카드 인쇄" })).toBeVisible();
  });

  test("반성 카드 인쇄 미리보기: UI 숨김·A4 2장·면책 문구", async ({ page }) => {
    test.setTimeout(180_000);
    await finishFourWeeks(page);
    await page.locator("#final-reflection-0").fill("첫 자리 배치에서 공정함과 편안함을 함께 고민했어요.");
    await page.getByRole("link", { name: "반성 카드 인쇄" }).click();
    await expect(page).toHaveURL(/#\/print/);
    await expect(page.locator(".sheet")).toHaveCount(2);
    await expect(page.locator(".sheet").first()).toContainText("가상 학급 시뮬레이션");
    await expect(page.locator(".sheet-footer").first()).toContainText("실제 학생/교사 평가 아님");
    await expect(page.locator(".sheet").nth(1)).toContainText("첫 자리 배치에서 공정함과 편안함을 함께 고민했어요.");

    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".print-toolbar")).toBeHidden();
    await expect(page.locator(".site-header, .site-footer")).toHaveCount(0);
    await expect(page.locator(".sheet").first()).toBeVisible();

    const pdfPages = async (): Promise<number> => {
      const pdf = await page.pdf({
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: "0", bottom: "0", left: "0", right: "0" },
        displayHeaderFooter: false,
      });
      return (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    };
    expect(await pdfPages()).toBe(2);

    // 잉크 절약 템플릿: 색면을 걷어내고도 A4 2장
    await page.emulateMedia({ media: "screen" });
    await page.locator('input[name="print-template"][value="ink"]').check();
    await expect(page.locator(".page-print")).toHaveAttribute("data-template", "ink");
    await expect(page.locator(".print-template-note")).toContainText("잉크를 아껴요");
    await page.emulateMedia({ media: "print" });
    expect(await pdfPages()).toBe(2);

    // 워크시트 템플릿: 최종 성찰이 빈칸으로 인쇄된다.
    await page.emulateMedia({ media: "screen" });
    await page.locator('input[name="print-template"][value="worksheet"]').check();
    await expect(page.locator(".page-print")).toHaveAttribute("data-template", "worksheet");
    await expect(page.locator(".sheet-worksheet .print-answer-lines")).toHaveCount(3);
    await expect(page.locator(".sheet-worksheet")).not.toContainText("첫 자리 배치에서 공정함과 편안함을 함께 고민했어요.");
    await page.emulateMedia({ media: "print" });
    expect(await pdfPages()).toBe(2);
  });

  test("지난 운영 기록 3개 상한·보기·삭제 2차 확인·같은 시드로 다시", async ({ page }) => {
    await page.goto("/#/home");
    await page.evaluate((key) => {
      const metric = (a: number, b: number, c: number, d: number) => ({ participation: a, safety: b, fairness: c, responsibility: d });
      const makeRun = (n: number) => ({
        id: `r${n}`,
        seed: 1000 + n,
        className: `기록 ${n}`,
        date: new Date(Date.UTC(2026, 11, 20 + n)).toISOString(),
        metrics: metric(60 + n, 61 + n, 62 + n, 63 + n),
        initialMetrics: metric(55, 56, 57, 58),
        tags: ["공정", "책임"],
        cardIds: ["seating-1", "grouping-1", "event-3", "assessment-4"],
        history: [1, 2, 3, 4].map((week) => ({ week, metrics: metric(60 + n, 61 + n, 62 + n, 63 + n) })),
        choices: [],
        story: `기록 ${n}의 4주 이야기입니다.`,
        weeklyReflectionCount: 4,
      });
      localStorage.setItem(key, JSON.stringify([makeRun(5), makeRun(4), makeRun(3), makeRun(2)]));
    }, RUNS_KEY);
    await page.reload();
    await expect(page.locator(".run-card")).toHaveCount(3);
    await expect(page.locator(".run-card .run-name")).toHaveText(["기록 5", "기록 4", "기록 3"]);

    // 학급 비교 보드: 2~3개 선택, 두 개 밑으로는 줄일 수 없다.
    await page.getByRole("button", { name: "학급 비교 보드" }).click();
    const board = page.getByRole("dialog", { name: "학급 비교 보드" });
    await expect(board).toBeVisible();
    await expect(board.locator(".compare-check")).toHaveCount(3);
    await expect(board.locator(".compare-metrics-table")).toBeVisible();
    await board.locator('input[name="compare-run"]').nth(0).uncheck();
    // 두 개 밑으로는 줄일 수 없어 두 번째 해제는 되돌려진다.
    await board.locator('input[name="compare-run"]').nth(1).click();
    await expect(board.locator('input[name="compare-run"]:checked')).toHaveCount(2);
    await expect(board.locator(".compare-hint")).toContainText("두 개 이상");
    await page.keyboard.press("Escape");
    await expect(board).toHaveCount(0);

    await page.getByRole("button", { name: "보기", exact: true }).first().click();
    const detail = page.getByRole("dialog");
    await expect(detail).toContainText("기록 5 · 지난 운영");
    await expect(detail).toContainText("기록 5의 4주 이야기입니다.");
    await page.keyboard.press("Escape");
    await expect(detail).toHaveCount(0);
    await expect(page.getByRole("button", { name: "보기", exact: true }).first()).toBeFocused();

    // 1차 확인에서 취소하면 기록이 남는다.
    await page.getByRole("button", { name: "기록 5 기록 삭제" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "취소" }).click();
    await expect(page.locator(".run-card")).toHaveCount(3);

    // 2차 확인까지 통과해야 삭제된다.
    await page.getByRole("button", { name: "기록 5 기록 삭제" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "삭제할게요" }).click();
    const second = page.getByRole("dialog");
    await expect(second).toContainText("정말 삭제할까요?");
    await second.getByRole("button", { name: "기록 삭제" }).click();
    await expect(page.locator(".run-card")).toHaveCount(2);
    await expect(page.locator(".run-card .run-name")).toHaveText(["기록 4", "기록 3"]);

    await page.getByRole("button", { name: "같은 시드로 다시" }).first().click();
    await expect(page).toHaveURL(/#\/class/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("기록 4 교실 배치도");
  });

  test("오프라인 새로고침 뒤에도 전체 흐름 동작, 외부 네트워크 요청 0건", async ({ page, context }) => {
    const origin = new URL(page.url() === "about:blank" ? "http://127.0.0.1:4178" : page.url()).origin;
    const externalRequests: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (!url.startsWith("http")) return;
      if (new URL(url).origin !== origin) externalRequests.push(url);
    });

    await page.goto("/#/home");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("가상 학급");

    await startClass(page, { name: "오프라인 반", seed: "77" });
    await page.getByRole("link", { name: "오늘의 결정 보러 가기" }).click();
    await chooseDecision(page, 0);
    await expect(page.locator(".result-card")).toBeVisible();
    expect(externalRequests).toEqual([]);
    await context.setOffline(false);
  });

  test("키보드만으로 라디오 선택 → 결과 → 다음 주 → 4주 결산까지 진행", async ({ page }) => {
    test.setTimeout(180_000);
    await startClass(page, { name: "키보드 반", seed: "21" });

    for (let week = 1; week <= 4; week += 1) {
      // 교실 화면: 오늘의 결정 링크로 이동
      await tabUntil(page, (a) => a.tag === "A" && a.text.includes("오늘의 결정 보러 가기"));
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#\/decision/);
      await expect(page.locator(".page-decision")).toBeVisible();

      // 라디오: Tab으로 도달 → 화살표로 이동 → Enter로 제출
      await tabUntil(page, (a) => a.name === "decision-option" && a.type === "radio");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#\/result/);
      await expect(page.locator(".result-card")).toBeVisible();

      // 사건 결과 → 다음 사건 → 주간 반성
      for (let guard = 0; guard < 8; guard += 1) {
        if (await page.locator(".page-week").count()) break;
        if (await page.locator(".event-card").count()) {
          if (await page.locator(".event-observe").count()) {
            await tabUntil(page, (a) => a.tag === "BUTTON" && a.text.includes("이 장면의 결과 보기"));
            await page.keyboard.press("Enter");
          } else {
            await tabUntil(page, (a) => a.name === "event-option" && a.type === "radio");
            await page.keyboard.press("ArrowDown");
            await tabUntil(page, (a) => a.tag === "BUTTON" && a.text.includes("이렇게 하겠다"));
            await page.keyboard.press("Enter");
          }
          await expect(page.locator(".result-card")).toBeVisible();
        } else {
          await tabUntil(page, (a) => a.tag === "BUTTON" && (a.text.includes("사건 보기") || a.text.includes("금요일 반성으로")));
          await page.keyboard.press("Enter");
          await expect(page.locator(".event-card, .page-week").first()).toBeVisible();
        }
      }

      await expect(page.locator(".page-week")).toBeVisible();
      const finishLabel = week < 4 ? "이번 주를 마치고" : "4주를 마치고 결산 보기";
      await tabUntil(page, (a) => a.tag === "BUTTON" && a.text.includes(finishLabel));
      await page.keyboard.press("Enter");
      await expect(page.locator(week < 4 ? ".page-class" : ".page-ending")).toBeVisible();
    }

    await expect(page).toHaveURL(/#\/ending/);
    await expect(page.locator(".final-metric")).toHaveCount(4);
    await expect(page.locator(".page-ending")).toBeVisible();
  });

  test("prefers-reduced-motion과 320px 폭 레이아웃", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 320, height: 720 });
    await startClass(page, { name: "작은 반", seed: "9" });
    await page.getByRole("link", { name: "오늘의 결정 보러 가기" }).click();
    await expect(page.locator(".page-decision")).toBeVisible();

    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      pulseAnimation: getComputedStyle(document.querySelector(".btn-pulse")!, "::after").animationName,
      reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    }));
    expect(layout.overflow).toBeLessThanOrEqual(0);
    expect(layout.reduced).toBe(true);
    expect(layout.pulseAnimation).toBe("none");

    await page.goto(page.url().replace(/#\/decision/, "#/class"));
    await expect(page.locator(".page-class")).toBeVisible();
    await expect(page.locator(".mobile-board")).toBeVisible();
    await expect(page.locator(".classroom-svg")).toBeHidden();
    const classOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(classOverflow).toBeLessThanOrEqual(0);
  });

  test("지표 예측→실제 비교와 이번 주 분기 비교", async ({ page }) => {
    await startClass(page, { name: "예측 반", seed: "4821" });
    await page.getByRole("link", { name: "오늘의 결정 보러 가기" }).click();
    await expect(page).toHaveURL(/#\/decision/);
    await page.getByRole("button", { name: "공정 예상: 오름" }).click();
    await page.getByRole("button", { name: "안전 예상: 내림" }).click();
    await page.locator("#prediction").fill("공정은 오르고 안전은 내려갈 것 같아요");
    await page.locator('input[name="decision-option"]').first().check();
    await page.getByRole("button", { name: "이 선택을 한다" }).click();
    await expect(page).toHaveURL(/#\/result/);
    await expect(page.locator(".prediction-compare-item")).toHaveCount(2);
    await expect(page.locator(".prediction-compare")).toContainText("예상과 같았어요");
    await expect(page.locator(".prediction-compare")).toContainText("예상과 달랐어요");

    // 다시 하기 → 예측 초기화, 다른 선택 → 이전 선택과 비교
    await page.getByRole("button", { name: "이번 주 다시 하기" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "이번 주 다시 하기" }).click();
    await expect(page).toHaveURL(/#\/decision/);
    await expect(page.locator(".direction-toggle[aria-pressed='true']")).toHaveCount(0);
    await expect(page.locator('input[name="decision-option"]:checked')).toHaveCount(0);
    await page.locator('input[name="decision-option"]').nth(1).check();
    await page.getByRole("button", { name: "이 선택을 한다" }).click();
    await expect(page).toHaveURL(/#\/result/);
    await expect(page.locator(".result-branch-compare .branch-card")).toHaveCount(2);
    await expect(page.locator(".result-branch-compare")).toContainText("무작위 추첨으로 정한다");
    await expect(page.locator(".result-branch-compare")).toContainText("친한 친구끼리 앉게 한다");

    await page.getByRole("button", { name: "화요일 사건 보기" }).click();
    await finishEvents(page);
    await expect(page.locator(".week-branch-compare .branch-card")).toHaveCount(2);
    await expect(page.locator(".week-branch-compare")).toContainText("이전 도전 1");
    await expect(page.locator(".week-branch-compare")).toContainText("지금 · 주간 반성");
  });

  test("수업 운영 모드: 타이머·질문 덱·시드 QR·역할/질문 카드 인쇄", async ({ page }) => {
    await page.goto("/#/home");
    await page.getByRole("link", { name: "수업 운영 모드 열기" }).click();
    await expect(page).toHaveURL(/#\/lesson/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("수업 운영 모드");
    await expect(page.locator("#lesson-timer")).toHaveText("40:00");
    await page.getByRole("button", { name: "타이머 시작" }).click();
    await expect.poll(async () => page.locator("#lesson-timer").textContent()).not.toBe("40:00");
    await page.getByRole("button", { name: "일시정지" }).click();
    await page.getByRole("button", { name: "다음 질문 →" }).click();
    await expect(page.locator(".question-count")).toHaveText("질문 2 / 6");

    await page.locator("#lesson-share-seed").fill("2026");
    await page.getByRole("button", { name: "QR 코드 만들기" }).click();
    const qr = page.locator(".qr-image");
    await expect(qr).toBeVisible();
    await expect(qr).toHaveAttribute("src", /^data:image\/png;base64,/);
    await expect(page.locator(".qr-link-text")).toContainText("seed=2026");
    await expect(page.locator(".qr-link-text")).toContainText("pack=core");

    await page.getByRole("link", { name: "역할·질문 카드 인쇄" }).click();
    await expect(page).toHaveURL(/#\/print-roles/);
    await expect(page.locator(".sheet")).toHaveCount(2);
    await expect(page.locator(".role-card")).toHaveCount(4);
    await expect(page.locator(".question-card")).toHaveCount(6);
    await expect(page.locator(".page-print-roles")).toContainText("실제 학생/교사 평가 아님");
    const pdf = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", bottom: "0", left: "0", right: "0" },
      displayHeaderFooter: false,
    });
    expect((pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(2);
  });

  test("확장 팩 선택과 교사용 사용자 팩 저장", async ({ page }) => {
    await page.goto("/#/home");
    await page.locator("#pack-id").selectOption("pack-exam");
    await expect(page.locator(".pack-preview")).toContainText("시험 기간");
    await page.getByLabel("가상 학급 별칭").fill("시험 반");
    await page.getByLabel("시드").fill("2026");
    await page.getByRole("button", { name: "새 학급 시작" }).click();
    await expect(page).toHaveURL(/#\/class/);
    await expect(page.locator(".class-topbar")).toContainText("시험");
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "null"), STATE_KEY);
    expect(saved.packId).toBe("pack-exam");
    expect(saved.pendingCardId).toMatch(/^ex-/);

    await page.locator("a.brand").click();
    await expect(page).toHaveURL(/#\/home/);
    await page.getByRole("button", { name: "교사용 팩 편집" }).click();
    const dialog = page.getByRole("dialog", { name: "교사용 팩 편집" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "검증하고 저장" }).click();
    await expect(dialog.locator(".pack-status")).toContainText("사용자 팩을 저장했어요");
    await dialog.getByRole("button", { name: "닫기" }).last().click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("#pack-id option")).toHaveCount(6);
    await expect(page.locator("#pack-id")).toContainText("(사본)");
  });

  test("고대비 설정과 백업 내보내기·가져오기", async ({ page }) => {
    await startClass(page, { name: "백업 반", seed: "314" });
    await page.getByRole("button", { name: "메뉴" }).click();
    await page.getByRole("button", { name: "설정" }).click();
    const settings = page.getByRole("dialog", { name: "설정" });
    await expect(settings).toBeVisible();
    await expect(settings.locator(".backup-reminder")).toContainText("아직 백업하지 않았어요");
    await expect(settings.locator(".backup-usage")).toContainText("이 기기 저장 용량");

    await settings.locator('input[name="settings-contrast"]').check();
    await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
    await settings.locator('input[name="settings-readable-spacing"]').check();
    await expect(page.locator("html")).toHaveAttribute("data-readable-spacing", "true");

    const downloadPromise = page.waitForEvent("download");
    await settings.getByRole("button", { name: "백업 내보내기" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^classroom-sim-backup-\d{8}\.json$/);
    const savedPath = await download.path();
    expect(savedPath).toBeTruthy();
    const backup = JSON.parse(await readFile(savedPath!, "utf8"));
    expect(backup.app).toBe("classroom-sim");
    expect(backup.state.className).toBe("백업 반");
    expect(backup.settings.contrast).toBe("high");
    expect(backup.settings.readableSpacing).toBe(true);
    await expect(settings.locator(".backup-reminder")).toContainText("오늘 백업했어요");

    await page.keyboard.press("Escape");
    await expect(settings).toHaveCount(0);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
    await expect(page.locator("html")).toHaveAttribute("data-readable-spacing", "true");
    await expect(page.locator(".class-topbar")).toContainText("백업 반");

    await page.evaluate(() => localStorage.clear());
    await page.goto("/#/home");
    await page.reload();
    await page.getByRole("button", { name: "설정" }).click();
    const settings2 = page.getByRole("dialog", { name: "설정" });
    await settings2.locator("#settings-import-file").setInputFiles(savedPath!);
    const confirm = page.getByRole("dialog", { name: "백업을 가져올까요?" });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "백업 가져오기" }).click();
    await expect(settings2).toHaveCount(0);
    await expect(page.locator(".continue-box")).toContainText("백업 반");
    await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
    await expect(page.locator("html")).toHaveAttribute("data-readable-spacing", "true");
  });

  test("영향 학생·예측 꼬리 질문·타임라인·결과 공유·교실 비교 왕복", async ({ page }) => {
    test.setTimeout(240_000);
    await startClass(page, { name: "공유 반", seed: "4821" });
    await page.getByRole("link", { name: "오늘의 결정 보러 가기" }).click();
    await expect(page.locator(".page-decision")).toBeVisible();
    await page.getByRole("button", { name: "공정 예상: 오름" }).click();
    await page.getByRole("button", { name: "안전 예상: 내림" }).click();
    await page.locator('input[name="decision-option"]').first().check();
    await page.locator("#prediction").fill("공정은 오르고 안전은 내려갈 것 같아요");
    await page.getByRole("button", { name: "이 선택을 한다" }).click();
    await expect(page).toHaveURL(/#\/result/);
    await expect(page.locator(".mismatch-followup")).toContainText("예상과 실제가 달랐어요");

    // 영향 받은 학생 선택 → 저장 → 주간 반성에 표시
    await page.locator(".impact-chip").first().click();
    await expect(page.locator(".impact-chip[aria-pressed='true']")).toHaveCount(1);
    await expect(page.locator(".impact-detail")).toContainText("이번 선택 이후의 변화");
    const pickedName = (await page.locator(".impact-detail-head strong").first().textContent())!.trim();
    const picked = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "null").impactPicks, STATE_KEY);
    expect(picked).toHaveLength(1);
    expect(picked[0].week).toBe(1);

    await page.locator(".result-actions .btn-primary").first().click();
    await expect(page.locator(".event-card, .page-week").first()).toBeVisible();
    await finishEvents(page);
    await expect(page.locator(".impact-week-callout")).toContainText(pickedName);
    await completeWeek(page, "1주차 메모");
    for (let week = 2; week <= 4; week += 1) await playWeek(page, week % 3, `${week}주차 메모`);
    await expect(page).toHaveURL(/#\/ending/);

    // 타임라인 4주
    await expect(page.locator(".timeline-item")).toHaveCount(4);
    await expect(page.locator(".timeline-panel")).toContainText("우리 반 타임라인");
    await expect(page.locator(".timeline-item").first()).toContainText("첫 자리 배치");

    // 결과 공유: QR·토큰·JSON 내려받기
    await page.getByRole("button", { name: "결과 공유" }).click();
    const shareDialog = page.getByRole("dialog", { name: "결과 공유" });
    await expect(shareDialog).toBeVisible();
    await expect(shareDialog.locator(".result-share-qr")).toHaveAttribute("src", /^data:image\/png;base64,/, { timeout: 20_000 });
    const token = await shareDialog.locator("#result-share-token").inputValue();
    expect(token.startsWith("CSIM1:")).toBe(true);

    const jsonDownloadPromise = page.waitForEvent("download");
    await shareDialog.getByRole("button", { name: "결과 JSON 내려받기" }).click();
    const jsonDownload = await jsonDownloadPromise;
    const jsonPath = await jsonDownload.path();
    const shared = JSON.parse(await readFile(jsonPath!, "utf8"));
    expect(shared.kind).toBe("classroom-sim-result");
    expect(shared.className).toBe("공유 반");
    expect(shared.choices.length).toBeGreaterThan(0);

    const qrDownloadPromise = page.waitForEvent("download");
    await shareDialog.getByRole("button", { name: "QR 이미지 저장" }).click();
    const qrDownload = await qrDownloadPromise;
    const qrPath = await qrDownload.path();
    expect(qrDownload.suggestedFilename()).toMatch(/-qr\.png$/);
    await shareDialog.locator(".result-share-copy-col").getByRole("button", { name: "닫기" }).click();
    await expect(shareDialog).toHaveCount(0);

    // 인쇄 미리보기에 고른 학생 표시
    await page.getByRole("link", { name: "반성 카드 인쇄" }).click();
    await expect(page.locator(".print-weekly-impact").first()).toContainText(pickedName);

    // 홈 → 교실 비교(결과 모으기): QR 이미지 디코딩 + JSON 중복 제거 + 토큰 중복
    await page.goto("/#/home");
    await page.getByRole("button", { name: "교실 비교(결과 모으기)" }).click();
    const aggregateDialog = page.getByRole("dialog", { name: "교실 비교(결과 모으기)" });
    await expect(aggregateDialog).toBeVisible();
    await aggregateDialog.locator("#aggregate-qr-files").setInputFiles(qrPath!);
    await expect(aggregateDialog.locator(".aggregate-metric")).toHaveCount(4, { timeout: 20_000 });
    await expect(aggregateDialog.locator(".aggregate-loaded-bar .tag")).toHaveText("결과 1개");
    await expect(aggregateDialog.locator(".aggregate-card")).toHaveCount(12);

    await aggregateDialog.locator("#aggregate-json-files").setInputFiles(jsonPath!);
    await expect(aggregateDialog.locator(".pack-status")).toContainText("이미 불러온 결과");
    await expect(aggregateDialog.locator(".aggregate-loaded-bar .tag")).toHaveText("결과 1개");

    await aggregateDialog.locator("#aggregate-token-input").fill(token);
    await aggregateDialog.getByRole("button", { name: "문자열 불러오기" }).click();
    await expect(aggregateDialog.locator(".pack-status")).toContainText("중복 1개");
    await expect(aggregateDialog.locator(".aggregate-loaded-bar .tag")).toHaveText("결과 1개");
  });

  test("교사용 팩 편집 폼: 실시간 미리보기·JSON 동기화·긴 4주 템플릿 저장", async ({ page }) => {
    await page.goto("/#/home");
    await page.getByRole("button", { name: "교사용 팩 편집" }).click();
    const dialog = page.getByRole("dialog", { name: "교사용 팩 편집" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("tab", { name: "카드 편집" })).toHaveAttribute("aria-selected", "true");
    await expect(dialog.locator("#pack-card-title")).toHaveValue("첫인사, 이름 외우기");

    await dialog.locator("#pack-title").fill("폼으로 만든 팩");
    await dialog.locator("#pack-card-title").fill("첫인사 이름 빙고");
    await expect(dialog.locator(".pack-preview-card-title")).toHaveText("첫인사 이름 빙고");
    await expect(dialog.locator(".pack-balance-summary")).toContainText("한쪽으로 치우치지 않았어요");

    await dialog.getByRole("tab", { name: "JSON" }).click();
    await expect(dialog.locator("#pack-json")).toHaveValue(/폼으로 만든 팩/);
    await expect(dialog.locator("#pack-json")).toHaveValue(/첫인사 이름 빙고/);
    await dialog.getByRole("tab", { name: "카드 편집" }).click();
    await expect(dialog.locator("#pack-panel-form")).toBeVisible();

    await dialog.getByRole("button", { name: "이 주차 카드 추가" }).click();
    await expect(dialog.locator("#pack-card-select option")).toHaveCount(5);
    await dialog.getByRole("button", { name: "선택지 추가" }).click();
    await expect(dialog.locator(".pack-option-editor")).toHaveCount(3);
    const firstOption = dialog.locator(".pack-option-editor").first();
    const effectsBefore = await firstOption.locator(".pack-effect-row").count();
    await firstOption.getByRole("button", { name: "효과 규칙 추가" }).click();
    await expect(firstOption.locator(".pack-effect-row")).toHaveCount(effectsBefore + 1);
    const firstEffect = firstOption.locator(".pack-effect-row").first();
    await firstEffect.getByLabel("효과 1 적용 대상").selectOption("condition");
    await expect(firstEffect.locator(".pack-condition-row")).toBeVisible();

    await dialog.getByRole("button", { name: "검증하고 저장" }).first().click();
    await expect(dialog.locator(".pack-status")).toContainText("사용자 팩을 저장했어요");
    await expect(dialog.locator(".pack-errors")).toBeHidden();

    // 긴 4주 템플릿(기본 팩 복제, 16장)도 폼에서 열고 저장할 수 있다.
    await dialog.getByRole("button", { name: "긴 4주 템플릿" }).click();
    await expect(dialog.locator("#pack-card-select option")).toHaveCount(16);
    await expect(dialog.locator("#pack-difficulty")).toHaveValue("middle");
    await expect(dialog.locator(".pack-option-editor")).toHaveCount(3);
    await dialog.getByRole("button", { name: "검증하고 저장" }).first().click();
    await expect(dialog.locator(".pack-status")).toContainText("사용자 팩을 저장했어요");
    await expect(dialog.locator(".pack-errors")).toBeHidden();
    await dialog.getByRole("button", { name: "닫기" }).last().click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("#pack-id option")).toHaveCount(7);
  });

  test("수업 운영 모드: 프로젝터 모드·관찰 메모 자동 저장·내려받기", async ({ page }) => {
    await page.goto("/#/lesson");
    await expect(page.locator(".page-lesson")).toBeVisible();
    await expect(page.locator(".read-aloud-button")).toContainText("질문 읽어 주기");
    await page.locator("#lesson-notes").fill("1모둠: 공정함을 고민함\n조용한 친구가 발표함");
    await expect(page.locator(".lesson-notes-status")).toContainText("자동 저장됨");
    const savedNotes = await page.evaluate(() => JSON.parse(localStorage.getItem("classroom-sim:v1:lesson-notes") || '""'));
    expect(savedNotes).toBe("1모둠: 공정함을 고민함\n조용한 친구가 발표함");

    const notesDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "관찰 메모 내려받기(.json)" }).click();
    const notesDownload = await notesDownloadPromise;
    const notes = JSON.parse(await readFile((await notesDownload.path())!, "utf8"));
    expect(notes.app).toBe("classroom-sim-lesson-notes");
    expect(notes.notes).toContain("1모둠");

    await page.getByRole("button", { name: "프로젝터 모드" }).click();
    const projector = page.getByRole("dialog", { name: "수업 진행 화면" });
    await expect(projector).toBeVisible();
    await expect(projector.locator(".projector-clock")).toHaveText("40:00");
    await projector.getByRole("button", { name: "타이머 시작" }).click();
    await expect.poll(async () => projector.locator(".projector-clock").textContent()).not.toBe("40:00");
    await projector.getByRole("button", { name: "다음 질문 →" }).click();
    await expect(projector.locator(".projector-question-count")).toHaveText("질문 2 / 6");
    await expect(page.locator(".question-count")).toHaveText("질문 2 / 6");
    await page.keyboard.press("Escape");
    await expect(projector).toHaveCount(0);

    await page.reload();
    await expect(page.locator("#lesson-notes")).toHaveValue("1모둠: 공정함을 고민함\n조용한 친구가 발표함");
    await expect(page.locator(".lesson-notes-status")).toContainText("불러온 메모");
  });

  test("axe 접근성 자동 검사: 홈·수업 운영·프로젝터·교실·의사결정·결과", async ({ page }) => {
    await page.goto("/#/home");
    await expect(page.locator(".page.home")).toBeVisible();
    await expectNoAxeViolations(page, "홈");

    await page.getByRole("link", { name: "수업 운영 모드 열기" }).click();
    await expect(page.locator(".page-lesson")).toBeVisible();
    await expectNoAxeViolations(page, "수업 운영 모드");
    await page.getByRole("button", { name: "프로젝터 모드" }).click();
    await expect(page.getByRole("dialog", { name: "수업 진행 화면" })).toBeVisible();
    await expectNoAxeViolations(page, "프로젝터 모드");
    await page.keyboard.press("Escape");
    await expect(page.locator(".projector-mode")).toHaveCount(0);

    await page.goto("/#/home");
    await startClass(page, { name: "접근성 반", seed: "5" });
    await expectNoAxeViolations(page, "교실 배치도");

    await page.getByRole("link", { name: "오늘의 결정 보러 가기" }).click();
    await expect(page.locator(".page-decision")).toBeVisible();
    await expectNoAxeViolations(page, "의사결정");

    await page.locator('input[name="decision-option"]').first().check();
    await page.getByRole("button", { name: "이 선택을 한다" }).click();
    await expect(page.locator(".page-result")).toBeVisible();
    await expectNoAxeViolations(page, "결과");
  });
});
