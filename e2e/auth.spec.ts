import { test, expect } from "@playwright/test";

test("로그인 취소 시 연습 상태와 기존 경로 유지", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => sessionStorage.setItem("practice", "saved"));
  await page.goto("/auth/callback?error=access_denied&next=%2F%3Fitem%3D7");
  await expect(page).toHaveURL(/\?item=7&login=cancelled$/);
  expect(await page.evaluate(() => sessionStorage.getItem("practice"))).toBe("saved");
});
