import { expect, test } from "@playwright/test";
import { OEM, visible } from "./helpers";

test("root redirects to a shop language", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(pl|ru)$/);
});

test("search by OEM number finds the part, with or without spaces", async ({ page }) => {
  for (const q of [OEM, OEM.replace(/\s/g, "")]) {
    await page.goto(`/pl/search?q=${encodeURIComponent(q)}`);
    await expect(page.locator(visible("main a[href*='/p/']")).first()).toBeVisible();
  }
});

test("product page: price, characteristics, language switch keeps the product", async ({ page }) => {
  await page.goto(`/ru/search?q=${encodeURIComponent(OEM)}`);
  await page.locator(visible("main a[href*='/p/']")).first().click();
  await expect(page.locator(visible("h1"))).toContainText("58-60524-03");
  await expect(page.locator(visible("main")).getByText("PLN").first()).toBeVisible();
  await page.locator("header a:has-text('PL')").click();
  await expect(page).toHaveURL(/\/pl\/p\//);
  await expect(page.locator(visible("h1"))).toContainText("58-60524-03");
});

test("guest checkout: validation, then the order is saved and the cart is emptied", async ({ page }) => {
  await page.goto(`/pl/search?q=${encodeURIComponent(OEM)}`);
  await page.locator(visible("main button:has-text('Do koszyka')")).first().click();
  await page.goto("/pl/checkout");
  await page.click("button:has-text('Zamówienie z obowiązkiem zapłaty')");
  await expect(page.getByText("Uzupełnij wymagane pola")).toBeVisible();
  await page.fill('input[name="fullName"]', "Test E2E");
  await page.fill('input[name="email"]', "e2e@example.com");
  await page.fill('input[name="phone"]', "600100200");
  await page.fill('input[name="lockerId"]', "WAW01M");
  await page.check('input[name="acceptTerms"]');
  await page.click("button:has-text('Zamówienie z obowiązkiem zapłaty')");
  await expect(page).toHaveURL(/\/pl\/order\/NC-\d{6}-[A-Z0-9]{6}$/);
  // bank transfer by default: account number, or a note that it comes by e-mail when not configured
  await expect(page.getByTestId("payment-info")).toContainText(/Numer rachunku|wyślemy wkrótce e-mailem/);
  await page.goto("/pl/cart");
  await expect(page.locator("header a[href='/pl/cart'] span.rounded-full")).toHaveCount(0);
});

// The page streams, so the status can already be 200 when the product turns out missing;
// Next then renders the not-found UI with a noindex robots tag.
test("unknown product shows the not-found page and is not indexed", async ({ page }) => {
  await page.goto("/pl/p/does-not-exist-xyz");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
});

test("recently viewed products and cart suggestions", async ({ page }) => {
  await page.goto(`/pl/search?q=${encodeURIComponent(OEM)}`);
  await page.locator(visible("main a[href*='/p/']")).first().click();
  await expect(page.locator(visible("h1"))).toContainText("58-60524-03");
  await page.goto("/pl");
  await expect(page.locator(visible("[data-testid='recently-viewed']"))).toContainText("58-60524-03");
  await page.goto(`/pl/search?q=${encodeURIComponent(OEM)}`);
  await page.locator(visible("main button:has-text('Do koszyka')")).first().click();
  await page.goto("/pl/cart");
  await expect(page.locator(visible("[data-testid='cart-suggestions'] a[href*='/p/']")).first()).toBeVisible();
});

test("payment: bank transfer by default, pay at pickup only with pickup", async ({ page }) => {
  await page.goto(`/pl/search?q=${encodeURIComponent(OEM)}`);
  await page.locator(visible("main button:has-text('Do koszyka')")).first().click();
  await page.goto("/pl/checkout");
  const pay = page.getByTestId("payment-methods");
  await expect(pay).toContainText("Przelew tradycyjny");
  await expect(pay).not.toContainText("Płatność przy odbiorze");
  await page.locator("label:has-text('Odbiór osobisty') input[type=radio]").check();
  await pay.locator("label:has-text('Płatność przy odbiorze') input[type=radio]").check();
  await page.fill('input[name="fullName"]', "Test E2E");
  await page.fill('input[name="email"]', "e2e@example.com");
  await page.fill('input[name="phone"]', "600100200");
  await page.check('input[name="acceptTerms"]');
  await page.click("button:has-text('Zamówienie z obowiązkiem zapłaty')");
  await expect(page).toHaveURL(/\/pl\/order\/NC-/);
  await expect(page.getByTestId("payment-info")).toContainText("Płatność przy odbiorze");
});
