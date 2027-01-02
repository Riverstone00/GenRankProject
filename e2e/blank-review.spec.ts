import { test, expect } from "@playwright/test";
test("빈칸리뷰 첫 HTML과 원문", async ({ request }) => {
  const html = await (await request.get("/review")).text();
  expect(html).toContain("지금 앉은 자리");
  expect(html).toContain("genrank.com/ko-kr/q/places-cafes--seoul-mapo?week=");
  expect(html).not.toMatch(/response_text|GENRANK_API_KEY/);
});
test("방문 메모 편집, 직접 입력과 수동 복사", async ({ page }, info) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.goto("/review");
  await page.screenshot({ path: info.outputPath("review.png") });
  const button = page.getByText("초안 복사");
  await expect(button).toBeDisabled();
  const own = page.getByLabel("직접 한 줄 추가");
  await own.fill("창가에 앉았어요.");
  await expect(button).toBeEnabled();
  await own.fill("   ");
  await expect(button).toBeDisabled();
  await page.getByText("제 자리 옆에 콘센트가 보여요.").click();
  await expect(button).toBeEnabled();
  await page.getByLabel("문장 1 수정").fill("창가에 콘센트가 있어요.");
  await button.click();
  await expect(page.getByRole("status")).toContainText("직접 복사");
  await expect(page.locator("#draft")).toHaveValue(
    "주문하고 기다리며 남기는 글입니다. 창가에 콘센트가 있어요.",
  );
  await page.getByLabel("방문 시점").selectOption({ label: "이용 완료" });
  await expect(page.locator("#draft")).toHaveValue("창가에 콘센트가 있어요.");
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
test("답변 전후 다음 버튼과 질문별 근거 및 직접 링크", async ({ page }) => {
  await page.goto("/review");
  const next = page.getByRole("button", { name: "다음", exact: true });
  const links = page
    .getByRole("group", { name: "지역별 GenRank 원문" })
    .getByRole("link");
  await expect(links).toHaveCount(7);
  await expect(links.first()).toBeVisible();
  await expect(page.getByText(/‘콘센트’ 표현/)).toBeVisible();
  await expect(page.getByText(/‘디저트’ 표현/)).toHaveCount(0);
  await next.click();
  await expect(page.locator("#draft")).toHaveValue("");
  await page.getByLabel("방문 목적").selectOption({ label: "대화" });
  await expect(page.getByText(/‘테이블 간격’ 표현/)).toBeVisible();
  await page.getByText("옆 테이블과 간격이 넉넉했어요.").click();
  await next.click();
  await expect(page.locator("#draft")).toHaveValue(/간격이 넉넉/);
  await page.getByText("지역과 가게 선택", { exact: false }).click();
  page.once("dialog", (d) => d.accept());
  await page.locator("details select").selectOption({ label: "마포" });
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveAttribute(
    "href",
    /places-cafes--seoul-mapo\?week=/,
  );
});
test("JS 없이 공개 기록, 출처, 공유 이미지와 사이트맵 확인", async ({
  browser,
  request,
  baseURL,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  const xml = await (await request.get("/review/sitemap.xml")).text();
  await page.goto("/review");
  const titles = new Set<string>();
  for (const prefix of ["category", "question", "place", ""]) {
    const path = new URL(page.url()).pathname;
    expect(xml).toContain(path + "</loc>");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(path + "$"),
    );
    titles.add(await page.title());
    await expect(
      page.locator('main a[href*="genrank.com/ko-kr/q/"]').first(),
    ).toBeVisible();
    const image = await page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    const card = new URL(image!);
    const response = await request.get(card.pathname + card.search);
    expect(response.headers()["content-type"]).toContain("image/png");
    if (prefix) {
      const href = await page
        .locator('main a[href^="/review/' + prefix + '/"]')
        .first()
        .getAttribute("href", { timeout: 3000 });
      await page.goto(href!);
    }
  }
  expect(titles.size).toBe(4);
  expect((await request.get("/review/place/invalid")).status()).toBe(404);
  await page.close();
});
test("다섯 화면 너비에서 키보드로 질문 이동과 초안 편집", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/review");
    await page.getByText("제 자리 옆에 콘센트가 보여요.").click();
    await page
      .getByRole("button", { name: "다음", exact: true })
      .press("Enter");
    await expect(page.locator("#prompt")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator("#prompt button").first()).toBeFocused();
    await page.getByLabel("문장 1 수정").fill("창가 자리에서 작업했어요.");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
