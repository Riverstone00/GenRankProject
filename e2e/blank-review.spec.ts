import { test, expect } from "@playwright/test";
test("빈칸리뷰 첫 HTML과 원문", async ({ request }) => {
  const html = await (await request.get("/review")).text();
  expect(html).toContain("지금 앉은 자리");
  expect(html).toContain("genrank.com/ko-kr/q/places-cafes--seoul-mapo?week=");
  expect(html).not.toMatch(/response_text|GENRANK_API_KEY/);
});
test("방문 메모 편집, 혜택 표시와 수동 복사", async ({ page }, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.goto("/review");
  await page.screenshot({ path: info.outputPath("review.png") });
  await page.getByText("제 자리 옆에 콘센트가 보여요.").click();
  await page.getByLabel("문장 1 수정").fill("창가에 콘센트가 있어요.");
  await page.getByText("참여해요").click();
  const button = page.getByText("초안 복사");
  await expect(button).toBeDisabled();
  await page
    .getByLabel("실제 혜택과 제공 조건")
    .fill("리뷰 작성 조건으로 음료를 받습니다.");
  await button.click();
  await expect(page.getByRole("status")).toContainText("직접 복사");
  await expect(page.locator("#draft")).toHaveValue(
    /음료를 받습니다.*창가에 콘센트/s,
  );
  await page.getByLabel("방문 시점").selectOption({ label: "이용 완료" });
  await expect(page.locator("#draft")).toHaveValue(/받습니다.\n창가에 콘센트/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("방문 매장 선택과 지역 대체", async ({ page }) => {
  await page.goto("/review");
  await page.getByText("지역과 가게 선택", { exact: false }).click();
  await page.locator("details select").selectOption({ label: "마포" });
  await page.getByLabel("상호").fill("프릳츠");
  await page.getByRole("button", { name: "프릳츠 도화점" }).click();
  await expect(page.getByText(/AI 4곳이/)).toBeVisible();
  await page.getByText("선택 해제").click();
  await page.getByLabel("상호").fill("아직없는테스트가게");
  await expect(page.getByText(/일치하는 후보가/)).toBeVisible();
  await page.getByText("음식점", { exact: true }).click();
  await page.getByLabel("방문 목적").selectOption({ label: "혼자" });
  await expect(page.getByRole("heading", { name: /1인분/ })).toBeVisible();
});
