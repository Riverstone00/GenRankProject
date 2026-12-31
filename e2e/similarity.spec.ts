import { test, expect } from "@playwright/test";
test("private similarity requires login", async ({ page, request }) => {
  const res = await request.get("/api/me/similarity");
  expect(res.status()).toBe(401);
  await page.goto("/me/similarity");
  await expect(
    page.getByRole("button", { name: "Google로 로그인" }),
  ).toBeVisible();
});
test("similarity filters, examples, zero sample and category link", async ({
  page,
}) => {
  await page.route("**/api/me/similarity**", (route) => {
    const empty =
      new URL(route.request().url()).searchParams.get("mode") === "prediction";
    return route.fulfill({
      json: {
        count: empty ? 0 : 10,
        start: "2026-10-11",
        finish: "2026-12-27",
        minimum: 10,
        tied: false,
        leaders: empty ? [] : ["A", "B"],
        excluded: { "첫 추천 동률": 1 },
        stats: ["A", "B", "C"].map((name, i) => ({
          id: name,
          name,
          hits: i === 2 ? 3 : 7,
          matches: [
            {
              slug: "coffee",
              week: "2026-12-27",
              mode: "quiz",
              prompt: "커피 추천",
              mine: "라떼",
              first: "라떼",
              category: "products-food-coffee",
            },
          ],
          misses: [],
        })),
      },
    });
  });
  await page.goto("/me/similarity");
  await expect(page.getByText(/공동 최고/)).toBeVisible();
  await page.locator(".sim-list summary").first().click();
  await expect(
    page.getByText("커피 추천", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByText("같은 분야 퀴즈").first()).toHaveAttribute(
    "href",
    "/categories?category=products-food-coffee",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByLabel("모드", { exact: true }).selectOption("prediction");
  await expect(page.getByText("비교 가능한 답안 0/10개")).toBeVisible();
  await expect(page.getByText(/%/)).toHaveCount(0);
});
