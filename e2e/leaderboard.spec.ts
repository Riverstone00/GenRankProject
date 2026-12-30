import { test, expect } from "@playwright/test";
test("주간 랭킹 공개 필드, 탭과 예약 작업 권한", async ({
  page,
  request,
}, info) => {
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 360, height: 800 });
  const denied = await request.post("/api/internal/weekly");
  expect([401, 403]).toContain(denied.status());
  const res = await request.get("/api/leaderboard?mode=all");
  expect(res.status()).toBe(200);
  const result = await res.json();
  for (const row of result.rows)
    expect(Object.keys(row).sort()).toEqual([
      "mine",
      "nickname",
      "plays",
      "rank",
      "score",
    ]);
  await page.goto("/leaderboard");
  await expect(page.locator(".standings select")).toBeVisible();
  for (const name of ["퀴즈", "예측", "종합"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.getByText("순위를 불러오고 있어요.")).toHaveCount(0);
    await expect(page.getByText("순위 다시 불러오기")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
});
