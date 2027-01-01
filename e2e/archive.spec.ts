import { test, expect } from "@playwright/test";
test.use({ javaScriptEnabled: false });
test("T17 public archive and sources without JavaScript", async ({
  page,
  request,
}) => {
  await page.goto("/archive");
  await page.locator('a[href^="/category/"]').first().click();
  const previews = new Set<string>();
  for (const kind of ["category", "question", "entity"]) {
    if (kind !== "category")
      await page
        .locator('a[href^="/' + kind + '/"]')
        .first()
        .click();
    await expect(page.locator("article").first()).toContainText(
      /기준: \d{4}\.\d{2}\.\d{2}/,
    );
    await expect(page.locator("article p").first()).toContainText("언급");
    await expect(page.locator("article .source").first()).toHaveAttribute(
      "href",
      /^https:\/\/www.genrank.com\/ko-kr\/q\/.+\?week=/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp("/" + kind + "/"),
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /share/,
    );
    const url = new URL(
      (await page
        .locator('meta[property="og:image"]')
        .getAttribute("content"))!,
    );
    expect(url.searchParams.get("kind")).toBe(kind);
    const image = await request.get(url.pathname + url.search);
    expect(image.ok()).toBeTruthy();
    const bytes = await image.body();
    expect(bytes.length).toBeGreaterThan(10000);
    previews.add(bytes.toString("base64"));
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  expect(previews.size).toBe(3);
  expect((await request.get("/share?kind=unknown&key=x")).status()).toBe(404);
  expect((await request.get("/share")).headers()["content-type"]).toContain(
    "image/png",
  );
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    "/question/",
  );
  expect(await (await request.get("/me/similarity")).text()).toContain(
    "noindex",
  );
  expect(
    (
      await request.get("/question/unknown-not-a-real-slug", {
        headers: { "user-agent": "Googlebot" },
      })
    ).status(),
  ).toBe(404);
});
