import { expect, test } from "@playwright/test";
import { OEM, visible } from "./helpers";

const count = async (text: string | null) => Number((text ?? "").replace(/\D/g, ""));
const SLXI_300 = "/ru/thermo-king/trailer/slxi/slxi-300";

test("home: only the two makes, no quick sections", async ({ page }) => {
  await page.goto("/ru");
  const makes = page.locator(visible("[data-testid='make-card']"));
  await expect(makes).toHaveCount(2);
  await expect(makes.nth(0)).toContainText("Thermo King");
  await expect(makes.nth(1)).toContainText("Carrier Transicold");
  await expect(page.locator("main")).not.toContainText("Расходники для ТО");
  await expect(page.locator("main")).not.toContainText("Срочный ремонт");
});

test("tree: make -> type -> series -> model -> node, with breadcrumbs", async ({ page }) => {
  await page.goto("/ru");
  await page.locator(visible("[data-testid='make-card'] a:has-text('Thermo King')")).first().click();
  await expect(page).toHaveURL(/\/ru\/thermo-king$/);
  await page.locator(visible("main nav a:has-text('Прицепы')")).first().click();
  await expect(page).toHaveURL(/\/ru\/thermo-king\/trailer$/);
  await page.locator(visible("[data-testid='series-card'] a:has-text('SLXi')")).first().click();
  await expect(page).toHaveURL(/\/ru\/thermo-king\/trailer\/slxi$/);
  await page.locator(visible("[data-testid='model-link']:has-text('SLXi-300')")).click();
  await expect(page).toHaveURL(new RegExp(`${SLXI_300}$`));
  await page.locator(visible("[data-testid='node-tile'] a:has-text('Двигатель')")).first().click();
  await expect(page).toHaveURL(new RegExp(`${SLXI_300}/engine$`));
  const crumbs = page.locator(visible("nav[aria-label='breadcrumbs']"));
  for (const c of ["Каталог", "Thermo King", "Прицепы и полуприцепы", "SLXi", "SLXi-300", "Двигатель"]) await expect(crumbs).toContainText(c);
  // A parent node lists the parts of its children.
  const engine = await count(await page.locator(visible("[data-testid='parts-total']")).textContent());
  await page.locator(visible("[data-testid='node-tile'] a:has-text('Фильтры')")).click();
  await expect(page).toHaveURL(new RegExp(`${SLXI_300}/engine-filters$`));
  const filters = await count(await page.locator(visible("[data-testid='parts-total']")).textContent());
  expect(filters).toBeGreaterThan(0);
  expect(filters).toBeLessThan(engine);
});

test("part-number search on every catalog page", async ({ page }) => {
  for (const url of ["/ru/catalog", "/ru/thermo-king", "/ru/thermo-king/trailer", "/ru/thermo-king/trailer/slxi", SLXI_300, `${SLXI_300}/engine`]) {
    await page.goto(url);
    await expect(page.locator(visible("[data-testid='number-search']")).first()).toBeVisible();
  }
  await page.goto(SLXI_300);
  await page.locator(visible("[data-testid='number-search'] input[name='q']")).first().fill(OEM);
  await page.locator(visible("[data-testid='number-search'] button")).first().click();
  await expect(page).toHaveURL(/\/ru\/search\?q=/);
  await expect(page.locator(visible("main a[href*='/p/']")).first()).toBeVisible();
});

test("one part fits several models: listed under each, no duplicates", async ({ page }) => {
  await page.goto(`/ru/search?q=${encodeURIComponent(OEM)}`);
  await page.locator(visible("main a[href*='/p/']")).first().click();
  await expect(page).toHaveURL(/\/ru\/p\//);
  const compat = page.locator(visible("[data-testid='compatibility'] a"));
  await expect(compat.first()).toBeVisible();
  expect(await compat.count()).toBeGreaterThan(1);
  const slugEnd = new URL(page.url()).pathname.split("-").slice(-2).join("-"); // "...-nc-0001": the SKU ends every slug
  const models = await compat.evaluateAll((links) => links.slice(0, 2).map((a) => a.getAttribute("href")!));
  for (const href of models) {
    // The model's node page lists the part once (one card: photo link + name link).
    await page.goto(href);
    const cards = page.locator(visible(`main a[href*='/p/'][href$='-${slugEnd}']`));
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeLessThanOrEqual(2);
  }
});

test("model page filters by characteristics narrow the list and reset", async ({ page }) => {
  await page.goto(SLXI_300);
  const total = page.locator(visible("[data-testid='parts-total']"));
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

test("product characteristic links to its node page with the filter", async ({ page }) => {
  await page.goto(`${SLXI_300}?spec_refrigerant=R452A`);
  await page.locator(visible("main a[href*='/p/']")).first().click();
  await page.locator(visible("main table a:has-text('R452A')")).click();
  await expect(page).toHaveURL(/\/ru\/[a-z-]+\/[a-z-]+\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z-]+\?spec_refrigerant=R452A/);
});

test("old category and model addresses redirect to the tree (301)", async ({ request }) => {
  for (const [from, to] of [["/ru/c/urgent-repair", "/ru/catalog"], ["/pl/c", "/pl/catalog"], ["/pl/models", "/pl/catalog"]]) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status()).toBe(301);
    expect(res.headers().location).toMatch(new RegExp(`${to}$`));
  }
  const res = await request.get("/pl/models/999999", { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers().location).toMatch(/\/pl\/catalog$/);
});

test("blog article links to products", async ({ page }) => {
  await page.goto("/pl/blog");
  await page.locator(visible("main a[href*='/blog/']")).first().click();
  await expect(page.locator(visible("main a[href*='/p/']")).first()).toBeVisible();
});
