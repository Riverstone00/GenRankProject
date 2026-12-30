import { test, expect } from "@playwright/test";
test("홈 출처와 화면 폭", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "출처: GenRank.com" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
