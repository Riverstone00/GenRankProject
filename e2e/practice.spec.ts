import { test, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
const enabled = Boolean(
  process.env.PRACTICE_DB_PASSWORD ||
    (existsSync(".env.local") &&
      /^PRACTICE_DB_PASSWORD=.+/m.test(readFileSync(".env.local", "utf8"))),
);
test.use({ reducedMotion: "reduce" });
test.beforeEach(async ({ page }, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 360, height: 800 });
});
async function width(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
}
test("T01 T15 guest quiz, isolation, new question and reload", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.skip(!enabled, "Requires local snapshots");
  await page.goto("/");
  await width(page);
  await page.screenshot({ path: info.outputPath("home.png") });
  await page.getByText("퀴즈 시작하기").click();
  await page.locator("label").filter({ hasText: "커피" }).click();
  await page.locator("label").filter({ hasText: "PC 게임" }).click();
  await width(page);
  await page.getByText("선택한 분야로 시작").click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  const url = page.url();
  const order = await page.locator("label b").allTextContents();
  await page.reload();
  expect(await page.locator("label b").allTextContents()).toEqual(order);
  expect(await page.content()).not.toMatch(
    /response_text|Claude Haiku|answers":|GOCSPX-|sb_secret_|GENRANK_API_KEY/,
  );
  await width(page);
  await page.screenshot({ path: info.outputPath("quiz.png") });
  await page.locator("label").first().click();
  await page.locator("label").nth(1).click();
  await page.getByText("정답 확인하기").click();
  await expect(page.locator(".verdict")).toBeVisible();
  await expect(page.locator(".bar")).toHaveCount(4);
  await expect(page.locator(".evidence details")).toHaveCount(6);
  await width(page);
  await page.screenshot({ path: info.outputPath("result.png"), fullPage: true });
  const toggle = page.locator(".evidence > summary");
  const reply = page.locator(".evidence details").first();
  await expect(reply).toBeHidden();
  await expect(page.locator(".kicker")).toContainText("기준: ");
  await toggle.click();
  await reply.locator("summary").click();
  await expect(reply.locator("blockquote")).toBeVisible();
  await width(page);
  await toggle.click();
  await expect(reply).toBeHidden();
  await width(page);
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.locator(".share-result summary").click();
  await page.getByText("문구 복사").click();
  const text = await page.getByLabel("공유 문구").inputValue();
  expect(text).toContain("/categories?category=");
  expect(text).not.toContain(new URL(page.url()).pathname.split("/").pop()!);
  await width(page);
  const other = await browser.newContext({ baseURL });
  expect((await other.request.get(page.url())).status()).toBe(404);
  await other.close();
  await page.goto(url);
  await expect(page.locator(".verdict")).toBeVisible();
  await page.getByText("다음 문제").click();
  await expect(page.getByText("2 / 2")).toBeVisible();
});
test("T10 replay reveals next week only after submit", async ({ page }) => {
  test.skip(!enabled, "Requires local snapshots");
  await page.goto("/replay");
  await page.getByRole("link", { name: "2026.12.20" }).click();
  await page.getByRole("button", { name: /커피/ }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  expect(await page.content()).not.toMatch(
    /Claude Haiku|answers":|explanation|response_text/,
  );
  await width(page);
  await page.locator("label").first().click();
  await page.getByText("정답 확인하기").click();
  await expect(page.locator(".verdict")).toBeVisible();
  await expect(page.locator(".kicker")).toContainText("2026.12.27");
  const toggle = page.locator(".evidence > summary");
  const reply = page.locator(".evidence details").first();
  await expect(reply).toBeHidden();
  await expect(page.locator(".kicker")).toContainText("기준: ");
  await toggle.click();
  await reply.locator("summary").click();
  await expect(reply.locator("blockquote")).toBeVisible();
  await width(page);
  await toggle.click();
  await expect(reply).toBeHidden();
  await width(page);
});
