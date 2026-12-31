import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 360, height: 800 });
});
test("키보드 본문 이동, 과거 회차 제출과 동작 줄이기", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/replay");
  await page.keyboard.press("Tab");
  await expect(page.getByText("본문 바로가기")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator(".weeks a").first()).toBeFocused();
  await page.locator(".pick").first().press("Enter");
  const options = page.getByRole("radio");
  await options.first().press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(options.nth(1)).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(page.getByText("정답 확인하기")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".verdict")).toBeVisible();
  expect(
    await page
      .locator(".verdict, .bar progress")
      .evaluateAll((nodes) =>
        nodes.every((n) => getComputedStyle(n).animationName === "none"),
      ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test("랭킹 순위 이동 " + reducedMotion, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.route("**/api/leaderboard**", (route) => {
      const quiz = route.request().url().includes("mode=quiz");
      const rows = (quiz ? ["나비", "구름"] : ["구름", "나비"]).map(
        (nickname, i) => ({
          nickname,
          rank: i + 1,
          mine: nickname === "구름",
          score: 20 - 10 * i,
          plays: 2,
        }),
      );
      return route.fulfill({
        json: {
          rows,
          week: "2026-12-27",
          weeks: ["2026-12-27"],
          predictions: true,
          provisional: true,
        },
      });
    });
    await page.goto("/leaderboard");
    await expect(page.locator("tbody tr").first()).toContainText("구름");
    await page.evaluate(() => {
      const table = document.querySelector("tbody")!;
      new MutationObserver(() => {
        if (
          [...table.querySelectorAll("tr")].some((row) =>
            row.style.transform.includes("translate"),
          )
        )
          table.setAttribute("data-moved", "yes");
      }).observe(table, {
        attributes: true,
        attributeFilter: ["style"],
        subtree: true,
      });
    });
    const button = page.getByRole("button", { name: "퀴즈", exact: true });
    await button.press("Enter");
    await expect(page.locator("tbody tr").first()).toContainText("나비");
    await expect(button).toBeFocused();
    await expect(page.locator(".my-rank")).toContainText("2위");
    if (reducedMotion === "no-preference")
      await expect(page.locator("tbody")).toHaveAttribute("data-moved", "yes");
    else {
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      await expect(page.locator("tbody")).not.toHaveAttribute(
        "data-moved",
        "yes",
      );
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
