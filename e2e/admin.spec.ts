import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { adminPage, OEM, placeGuestOrder, uniqueEmail, visible } from "./helpers";

test("admin needs a sign-in; wrong password is refused", async ({ browser, request }) => {
  // a separate address for the failed attempt, so repeated runs don't trip the brute-force brake for other tests
  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` } })).newPage();
  const res = await request.get("/admin", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toContain("/admin-login?next=%2Fadmin");
  expect((await request.get("/admin/orders/export", { maxRedirects: 0, headers: { accept: "text/csv" } })).status()).toBe(401);
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin-login\?next=%2Fadmin%2Forders/);
  await page.fill('input[name="password"]', "wrong-password");
  await page.click("button:has-text('Войти')");
  await expect(page.locator("form [role=alert]")).toContainText("Неверный логин");
});

test("admin sections open", async ({ browser }) => {
  const page = await adminPage(browser);
  for (const [path, heading] of [
    ["/admin/overview", "Сводка"], ["/admin", "Товары"], ["/admin/tree", "Марки и серии"], ["/admin/assemblies", "Узлы"], ["/admin/attributes", "Характеристики"],
    ["/admin/models", "Модели"], ["/admin/articles", "Статьи"], ["/admin/orders", "Заказы"], ["/admin/customers", "Покупатели"], ["/admin/mail", "Письма"], ["/admin/messages", "Сообщения"], ["/admin/settings", "Настройки"],
  ] as const) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toContainText(heading);
  }
});

test("product edit: validation keeps input, photo upload and removal", async ({ browser }) => {
  const page = await adminPage(browser);
  page.on("dialog", (d) => d.accept());
  await page.goto("/admin/products/2");
  await page.fill('input[name="stockQty"]', "abc");
  await page.click("button:has-text('Сохранить')");
  await expect(page.getByText("Остаток: нужно целое число")).toBeVisible();
  await expect(page.locator('input[name="stockQty"]')).toHaveValue("abc");
  await page.fill('input[name="stockQty"]', "5");
  await page.click("button:has-text('Сохранить')");
  await expect(page.getByText("Сохранено:")).toBeVisible();

  const photos = page.locator("[data-testid='product-photos']");
  const before = await photos.locator("ul.grid > li img").count();
  const png = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#0b5cab" } }).png().toBuffer();
  await photos.locator('input[type="file"]').setInputFiles({ name: "e2e.png", mimeType: "image/png", buffer: png });
  await expect(photos.getByText("e2e.png: загружено")).toBeVisible();
  await expect(photos.locator("ul.grid > li img")).toHaveCount(before + 1);
  const src = await photos.locator("ul.grid > li img").last().getAttribute("src");
  expect((await page.request.get(src!)).headers()["content-type"]).toBe("image/webp");
  await photos.locator("ul.grid > li").last().locator("button[aria-label='Удалить фото']").click();
  await expect(photos.locator("ul.grid > li img")).toHaveCount(before);
});

test("catalog CSV export has the import columns", async ({ browser }) => {
  const page = await adminPage(browser);
  const res = await page.request.get("/admin/export");
  expect(res.status()).toBe(200);
  const header = (await res.text()).replace(/^﻿/, "").split("\n")[0];
  for (const col of ["sku", "oem_numbers", "name_pl", "image_urls", "assembly_slug", "specs"]) expect(header.split(",")).toContain(col);
});

test("overview links to products missing data", async ({ browser }) => {
  const page = await adminPage(browser);
  await page.goto("/admin/overview");
  await page.getByRole("link", { name: "Без фото" }).click();
  await expect(page).toHaveURL(/issue=no_photo/);
  await expect(page.locator('select[name="issue"]')).toHaveValue("no_photo");
});

test("CSV import from the admin: export, check, import back; bad file is refused", async ({ browser }) => {
  const page = await adminPage(browser);
  page.on("dialog", (d) => d.accept());
  const csv = Buffer.from(await (await page.request.get("/admin/export")).body());
  await page.goto("/admin/import");
  const form = page.locator("[data-testid='import-form']");
  await form.locator('input[type="file"]').setInputFiles({ name: "catalog.csv", mimeType: "text/csv", buffer: csv });
  await form.getByRole("button", { name: "Проверить" }).click();
  await expect(form.getByText("Ошибок нет. Можно импортировать.")).toBeVisible();
  await form.getByRole("button", { name: "Импортировать" }).click();
  await expect(form.getByText(/Готово: создано 0, обновлено \d+, в архив 0/)).toBeVisible({ timeout: 30_000 });

  const bad = "sku,status\nNC-X,weird\n";
  await form.locator('input[type="file"]').setInputFiles({ name: "bad.csv", mimeType: "text/csv", buffer: Buffer.from(bad) });
  await form.getByRole("button", { name: "Проверить" }).click();
  await expect(form.getByText(/Ошибок: \d+/)).toBeVisible();
  await expect(form.getByRole("button", { name: "Импортировать" })).toBeDisabled();
});

/** Clicks "Применить" and waits until the server action has answered, so the next page load sees the change. */
async function applyBulk(page: Page) {
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/admin"),
    page.locator("[data-testid='bulk-bar']").getByRole("button", { name: "Применить" }).click(),
  ]);
}

test("bulk change: set and remove a characteristic for selected products", async ({ browser }) => {
  const page = await adminPage(browser);
  await page.goto("/admin?q=NC-000");
  const rows = page.locator("tbody tr");
  await rows.nth(0).locator('input[name="ids"]').check();
  await rows.nth(1).locator('input[name="ids"]').check();
  const bar = page.locator("[data-testid='bulk-bar']");
  await bar.locator('select[name="bulkField"]').selectOption("attribute");
  await bar.locator('select[name="bulkAttribute"]').selectOption({ label: "Материал" });
  await bar.locator('input[name="bulkValue"]').fill("E2E-MAT");
  await applyBulk(page);
  const firstId = await rows.nth(0).locator('input[name="ids"]').getAttribute("value");
  await page.goto(`/admin/products/${firstId}`);
  await expect(page.locator("[data-testid='product-attributes'] label:has-text('Материал') input")).toHaveValue("E2E-MAT");

  await page.goto("/admin?q=NC-000");
  await rows.nth(0).locator('input[name="ids"]').check();
  await rows.nth(1).locator('input[name="ids"]').check();
  await bar.locator('select[name="bulkField"]').selectOption("attribute");
  await bar.locator('select[name="bulkAttribute"]').selectOption({ label: "Материал" });
  await applyBulk(page);
  await page.goto(`/admin/products/${firstId}`);
  await expect(page.locator("[data-testid='product-attributes'] label:has-text('Материал') input")).toHaveValue("");
});

test("orders: search, date filter and CSV export", async ({ browser }) => {
  const page = await adminPage(browser);
  await page.goto("/admin/orders");
  await page.fill('input[name="q"]', "no-such-customer-xyz");
  await page.click("button:has-text('Найти')");
  await expect(page).toHaveURL(/q=no-such-customer-xyz/);
  await expect(page.getByTestId("orders-summary")).toContainText("Найдено: 0");
  await page.goto("/admin/orders?from=2000-01-01&to=2000-01-02");
  await expect(page.getByTestId("orders-summary")).toContainText("Найдено: 0");
  const res = await page.request.get("/admin/orders/export?status=pending");
  expect(res.status()).toBe(200);
  const header = (await res.text()).replace(/^﻿/, "").split("\n")[0];
  for (const col of ["number", "email", "total_pln", "sku", "quantity"]) expect(header.split(",")).toContain(col);
});

test("order: status history, manager note, packing slip", async ({ browser, page }) => {
  const email = uniqueEmail("slip");
  const number = await placeGuestOrder(page, email);
  const admin = await adminPage(browser);
  await admin.goto(`/admin/orders?q=${encodeURIComponent(email)}`);
  await admin.click(`a:has-text('${number}')`);
  await expect(admin.locator(visible("h1"))).toContainText(number);
  await admin.fill('textarea[name="note"]', "Трек InPost 123");
  await admin.click("button:has-text('Добавить')");
  await expect(admin.getByTestId("order-history")).toContainText("Трек InPost 123");
  await admin.selectOption('select[name="status"]', "paid");
  await admin.uncheck('input[name="notify"]');
  await admin.click("button:has-text('Сохранить')");
  await expect(admin.getByTestId("order-history")).toContainText("→ Оплачен");
  // NC-0001 is in stock in the demo data: the piece was taken from stock when the order was placed
  await expect(admin.locator("tbody tr", { hasText: "NC-0001" }).locator("td").nth(4)).toHaveText("1");
  await admin.fill('input[name="trackingNumber"]', "620000 1234 5678");
  await admin.selectOption('select[name="status"]', "shipped");
  await admin.click("button:has-text('Сохранить')");
  await expect(admin.getByTestId("order-history")).toContainText("Номер посылки: 62000012345678");
  await expect(admin.getByTestId("order-history")).toContainText("→ Отправлен");
  await page.goto(`/pl/order/${number}`);
  await expect(page.locator(visible("[data-testid=tracking]"))).toContainText("62000012345678");
  await admin.click("a:has-text('Лист комплектации')");
  await expect(admin.locator(visible("h1"))).toContainText("Lista kompletacyjna");
  await expect(admin.locator("main")).toContainText("NC-0001");
  await expect(admin.locator("main")).toContainText("Razem sztuk: 1");
});

test("shop settings: free delivery threshold and pickup hours reach the shop", async ({ browser, page }) => {
  const admin = await adminPage(browser);
  await admin.goto("/admin/settings");
  await admin.fill('input[name="freeFromPln"]', "99999");
  await admin.fill('input[name="pickupHours"]', "pon.–pt. 9–17 (e2e)");
  await admin.fill('input[name="price_inpost_locker"]', "abc");
  await admin.click("button:has-text('Сохранить')");
  await expect(admin.locator("form [role=alert]")).toContainText("Цена доставки");
  await admin.fill('input[name="price_inpost_locker"]', "15.99");
  await admin.click("button:has-text('Сохранить')");
  await expect(admin.locator("form [role=status]")).toHaveText("Сохранено");
  try {
    await page.goto("/pl/info/delivery");
    await expect(page.locator(visible("main"))).toContainText("pon.–pt. 9–17 (e2e)");
    await expect(page.locator(visible("main"))).toContainText("Darmowa dostawa InPost przy zamówieniu od");
    await page.goto(`/pl/search?q=${encodeURIComponent(OEM)}`);
    await page.locator(visible("main button:has-text('Do koszyka')")).first().click();
    await page.goto("/pl/checkout");
    await expect(page.getByTestId("free-delivery-hint")).toBeVisible();
  } finally {
    await admin.goto("/admin/settings");
    await admin.fill('input[name="freeFromPln"]', "");
    await admin.fill('input[name="pickupHours"]', "");
    await admin.click("button:has-text('Сохранить')");
    await expect(admin.locator("form [role=status]")).toHaveText("Сохранено");
  }
});

test("catalog tree: new series and model appear in the shop, products get the whole series", async ({ browser }) => {
  const page = await adminPage(browser);
  const tag = `E2E${Date.now() % 100000}`;
  await page.goto("/admin/tree");
  const form = page.locator("details:has(summary:has-text('Новая серия Thermo King')) form");
  await page.locator("summary:has-text('Новая серия Thermo King')").click();
  await form.locator("select[name='typeId']").selectOption({ label: "Грузовики и фургоны" });
  await form.locator("input[name='name']").fill(tag);
  await form.locator("button:has-text('Создать')").click();
  await expect(form.getByText("Сохранено")).toBeVisible();

  await page.goto("/admin/models");
  const mform = page.locator("form").filter({ has: page.locator("button:has-text('Создать')") }).first();
  const seriesSel = mform.locator("select[name='seriesId']");
  await seriesSel.selectOption((await seriesSel.locator(`option:has-text('Thermo King · ${tag}')`).getAttribute("value"))!);
  await mform.locator("input[name='modelName']").fill(`${tag}-100`);
  await mform.locator("button:has-text('Создать')").click();
  await expect(mform.getByText("Сохранено")).toBeVisible();

  // Bulk: tick the first product on the list and add every model of the new series.
  await page.goto("/admin");
  await page.locator("input[name='ids']").first().check();
  await page.locator("select[name='bulkField']").selectOption("addSeries");
  const bulkSel = page.locator("select[name='bulkValue']");
  await bulkSel.selectOption((await bulkSel.locator(`option:has-text('Thermo King · ${tag}')`).getAttribute("value"))!);
  await page.click("button:has-text('Применить')");

  const slug = tag.toLowerCase();
  await expect.poll(async () => (await page.request.get(`/pl/thermo-king/truck/${slug}/${slug}-100`)).status()).toBe(200);
  await page.goto(`/pl/thermo-king/truck/${slug}/${slug}-100`);
  await expect(page.locator(visible("[data-testid='parts-total']"))).toContainText("1");

  // Clean up: delete the series (the model stays without a series and disappears from the shop).
  await page.goto("/admin/tree");
  const row = page.locator("[data-testid='series-row']").filter({ has: page.locator(`input[name='name'][value='${tag}']`) });
  await row.locator("input[name='confirm']").check();
  await row.locator("button:has-text('Удалить')").click();
  await expect(page.locator(`input[name='name'][value='${tag}']`)).toHaveCount(0);
});
