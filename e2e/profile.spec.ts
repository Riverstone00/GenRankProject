import { test, expect } from "@playwright/test";

test("unauthenticated API rejects reads and writes", async ({ request, baseURL }) => {
  const response = await request.get("/api/me/profile");
  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const write = await request.post("/api/me/profile", {
    headers: { Origin: baseURL! }, data: { nickname: "테스트" },
  });
  expect(write.status()).toBe(401);
});
test("nickname form handles conflict, saves and reloads with simulated session", async ({ page }) => {
  let nickname: string | null = null;
  await page.route("**/api/me/profile", async route => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON();
      if (body.nickname === "중복") return route.fulfill({ status: 409, json: { error: "이미 등록된 닉네임입니다." } });
      nickname = body.nickname;
    }
    await route.fulfill({ json: { nickname } });
  });
  await page.goto("/");
  await page.getByLabel("공개 닉네임").fill("중복");
  await page.getByRole("button", { name: "닉네임 등록" }).click();
  await expect(page.getByRole("region", { name: "참여 계정" }).getByRole("alert")).toContainText("이미 등록");
  await page.getByLabel("공개 닉네임").fill("호수");
  await page.getByRole("button", { name: "닉네임 등록" }).click();
  await expect(page.getByText("호수님, 반갑습니다!")).toBeVisible();
  await page.reload();
  await expect(page.getByText("호수님, 반갑습니다!")).toBeVisible();
});
