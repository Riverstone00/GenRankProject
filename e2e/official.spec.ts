import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { localDatabase } from "../lib/official/database";
import { list, submit } from "../lib/official/game";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

test("게스트 공식전 접근과 쓰기 차단", async ({ page, request, baseURL }) => {
  await page.goto("/");
  await page.getByText("이번 주 공식 퀴즈").click();
  await expect(
    page.getByRole("button", { name: "Google로 로그인" }),
  ).toBeVisible();
  await expect(page.locator("input[name=next]")).toHaveValue("/official");
  const response = await request.put(
    "/api/items/" + randomUUID() + "/prediction",
    { headers: { Origin: baseURL! }, data: {} },
  );
  expect(response.status()).toBe(401);
});

test("공식 퀴즈와 예측 저장, 수정, 새로고침, 내역 및 세션 만료", async ({
  page,
}, info) => {
  test.skip(!process.env.PRACTICE_DB_PASSWORD, "Local rounds required");
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 360, height: 800 });
  const db = localDatabase();
  const player = {
    id: randomUUID(),
    nickname: "demo-" + randomUUID().slice(0, 10),
  };
  const rollback = new Error("test rollback");
  try {
    await db.begin(async (tx) => {
      let expired = false;
      await page.route("**/api/rounds?*", async (route) => {
        const q = new URL(route.request().url()).searchParams;
        const items = await list(
          tx,
          player.id,
          null,
          q.get("mode") === "prediction" ? "prediction" : "quiz",
          undefined,
          q.has("history"),
        );
        await route.fulfill({ json: { items, now: Date.now() } });
      });
      await page.route("**/api/items/*?mode=quiz", async (route) => {
        const id = new URL(route.request().url()).pathname.split("/").at(-1)!;
        const [item] = await list(tx, player.id, null, "quiz", id);
        await route.fulfill({ json: item });
      });
      await page.route("**/api/items/*/*", async (route) => {
        if (expired) return route.fulfill({ status: 401, json: {} });
        const r = route.request();
        const path = new URL(r.url()).pathname.split("/");
        const item = await submit(
          tx,
          player,
          null,
          r.method() === "PUT" ? "prediction" : "quiz",
          path.at(-2)!,
          r.postDataJSON(),
        );
        if (r.method() === "POST") return route.abort("failed");
        await route.fulfill({ json: item });
      });
      await page.goto("/official");
      await expect(page.getByRole("radio")).toHaveCount(4);
      await expect(page.locator(".evidence")).toHaveCount(0);
      await expect(
        page.getByText("GenRank 질문 원문", { exact: false }),
      ).toHaveCount(0);
      await page.locator("label").first().click();
      await page.getByText("정답 제출하기").press("Enter");
      await expect(page.locator(".receipt")).toBeFocused();
      await expect(page.locator(".receipt")).toBeVisible();
      await page.reload();
      await expect(page.locator(".receipt")).toBeVisible();
      await page.locator(".evidence > summary").click();
      await expect(page.locator(".evidence details").first()).toBeVisible();
      await page.goto("/predict");
      await expect(page.locator(".trend")).toHaveCount(4);
      await page.locator("label").first().click();
      await page.getByText("예측 제출하기").click();
      await expect(page.locator(".receipt")).toContainText("접수 완료");
      await page.locator("label").nth(1).click();
      await expect(
        page.getByText("아직 변경 사항을 저장하지 않았어요."),
      ).toBeVisible();
      await expect(
        page.locator("label").first().locator(".saved-label"),
      ).toBeVisible();
      await page.getByText("예측 수정 저장").click();
      await expect(page.getByText("예측 수정 저장")).toBeDisabled();
      await expect(
        page.locator("label").nth(1).locator(".saved-label"),
      ).toBeVisible();
      await expect(
        page.getByText("아직 변경 사항을 저장하지 않았어요."),
      ).toHaveCount(0);
      await expect(page.locator(".receipt")).toContainText(
        await page.locator("label b").nth(1).innerText(),
      );
      await page.reload();
      await expect(page.getByRole("radio").nth(1)).toBeChecked();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
      await page.screenshot({
        path: info.outputPath("predict.png"),
        fullPage: true,
      });
      await page
        .getByRole("link", { name: /내 예측 내역/ })
        .first()
        .click();
      await expect(page.getByText("예측 수정하기")).toBeVisible();
      await page.getByText("예측 수정하기").click();
      await page.locator("label").nth(2).click();
      expired = true;
      await page.getByText("예측 수정 저장").click();
      await expect(
        page.getByRole("button", { name: "Google로 로그인" }),
      ).toBeVisible();
      await expect(page.locator("input[name=next]")).toHaveValue(
        /^\/predict\?item=/,
      );
      throw rollback;
    });
  } catch (e) {
    if (e !== rollback) throw e;
  } finally {
    await db.end();
  }
});
