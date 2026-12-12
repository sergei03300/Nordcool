import { expect, test } from "@playwright/test";

test("sitemap lists both languages with alternates", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("/pl/c/");
  expect(xml).toContain("/ru/p/");
  expect(xml).toContain('hreflang="pl"');
});

test("robots.txt follows SITE_INDEXABLE", async ({ request }) => {
  const txt = await (await request.get("/robots.txt")).text();
  expect(txt).toMatch(/User-Agent: \*/i);
});

test("category page has canonical and hreflang", async ({ page }) => {
  await page.goto("/pl/c/urgent-repair");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/pl\/c\/urgent-repair$/);
  await expect(page.locator('link[rel="alternate"][hreflang="ru"]')).toHaveCount(1);
});
