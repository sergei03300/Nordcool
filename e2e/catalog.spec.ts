import { expect, test } from "@playwright/test";
import { visible } from "./helpers";

const count = async (text: string | null) => Number((text ?? "").replace(/\D/g, ""));

test("category filters by characteristics narrow the list and reset", async ({ page }) => {
  await page.goto("/ru/c/urgent-repair");
  const total = page.locator(visible("main section > p")).first();
  const all = await count(await total.textContent());
  const filters = page.locator(visible("[data-testid='spec-filters']"));
  await filters.locator("a:has-text('24 V')").click();
  await expect(page).toHaveURL(/spec_voltage=24/);
  const filtered = await count(await total.textContent());
  expect(filtered).toBeGreaterThan(0);
  expect(filtered).toBeLessThan(all);
  await expect(page.locator('head meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  await filters.locator("a:has-text('Сбросить')").click();
  await expect(page).not.toHaveURL(/spec_/);
});

test("equipment model page: assemblies and filters", async ({ page }) => {
  await page.goto("/ru/models");
  await page.locator(visible("main a:has-text('Vector 1950')")).first().click();
  await page.locator(visible("main section a:has-text('Холодильный контур')")).click();
  await expect(page).toHaveURL(/assembly=refrigeration-circuit/);
  await expect(page.locator(visible("[data-testid='spec-filters']"))).toBeVisible();
});

test("product characteristic links to the filtered category", async ({ page }) => {
  await page.goto("/ru/c/urgent-repair?spec_refrigerant=R452A");
  await page.locator(visible("main a[href*='/p/']")).first().click();
  await page.locator(visible("main table a:has-text('R452A')")).click();
  await expect(page).toHaveURL(/spec_refrigerant=R452A/);
});

test("blog article links to products", async ({ page }) => {
  await page.goto("/pl/blog");
  await page.locator(visible("main a[href*='/blog/']")).first().click();
  await expect(page.locator(visible("main a[href*='/p/']")).first()).toBeVisible();
});
