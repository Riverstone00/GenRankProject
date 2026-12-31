import { test, expect } from "@playwright/test";
test("홈 출처와 화면 폭", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "출처: GenRank.com" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("내 주간 진행률, 새로고침과 비회원 보호", async ({
  page,
  request,
}, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 360, height: 800 });
  const denied = await request.get("/api/me/week");
  expect(denied.status()).toBe(401);
  expect(denied.headers()["cache-control"]).toContain("no-store");
  await page.route("**/api/me/profile", (r) =>
    r.fulfill({ json: { nickname: "테스트" } }),
  );
  let submitted = 0;
  await page.route("**/api/me/week", (r) =>
    r.fulfill({
      json: {
        rounds: [
          {
            mode: "quiz",
            total: 3,
            submitted: 3,
            score: 20,
            deadline: "01.03 00:00",
          },
          {
            mode: "prediction",
            total: 3,
            submitted,
            score: 0,
            deadline: "01.03 00:00",
          },
        ],
      },
    }),
  );
  await page.goto("/");
  const board = page.locator(".week-board");
  await expect(board).toContainText("20점 획득");
  await expect(board.getByText("제출 완료")).toHaveCount(1);
  await expect(board).toContainText("0 / 3 제출");
  submitted = 2;
  await page.reload();
  await expect(board).toContainText("2 / 3 제출");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(
    board.getByRole("link", { name: /다음 주 예측/ }),
  ).toHaveAttribute("href", "/predict");
});
