import { expect, test } from "@playwright/test";
import { OEM, uniqueEmail, visible } from "./helpers";

test("register, order with pre-filled data, see it in the account, delete the account", async ({ page }) => {
  const email = uniqueEmail("acc");
  await page.goto("/pl/account");
  await expect(page).toHaveURL(/\/pl\/account\/login\?next=/);
  await page.goto("/pl/account/register");
  await page.fill(visible('main input[name="fullName"]'), "Anna E2E");
  await page.fill(visible('main input[name="email"]'), email);
  await page.fill(visible('main input[name="password"]'), "haslo-e2e-1");
  await page.fill(visible('main input[name="password2"]'), "haslo-e2e-1");
  await page.check(visible('main input[name="acceptPrivacy"]'));
  await page.click(visible("main button:has-text('Załóż konto')"));
  await expect(page).toHaveURL(/\/pl\/account$/);

  const profile = page.locator(visible("[data-testid='profile-form']"));
  await profile.locator('input[name="phone"]').fill("600200300");
  await profile.locator('input[name="lockerId"]').fill("KRA01M");
  await profile.locator("button").click();
  await expect(profile.getByText("Zapisano")).toBeVisible();

  await page.goto(`/pl/search?q=${encodeURIComponent(OEM)}`);
  await page.locator(visible("main button:has-text('Do koszyka')")).first().click();
  await page.goto("/pl/checkout");
  await expect(page.locator('input[name="email"]')).toHaveValue(email);
  await expect(page.locator('input[name="lockerId"]')).toHaveValue("KRA01M");
  await page.check('input[name="acceptTerms"]');
  await page.click("button:has-text('Zamówienie z obowiązkiem zapłaty')");
  await expect(page).toHaveURL(/\/pl\/order\/NC-/);
  const number = page.url().split("/").pop()!;

  await page.goto("/pl/account");
  await expect(page.locator(visible("[data-testid='account-orders']"))).toContainText(number);

  const del = page.locator(visible("[data-testid='delete-form']"));
  await del.locator('input[name="currentPassword"]').fill("haslo-e2e-1");
  await del.locator("button").click();
  await expect(page).toHaveURL(/\/pl$/);
});

test("wrong password gives a generic error", async ({ page }) => {
  await page.goto("/pl/account/login");
  await page.fill(visible('main input[name="email"]'), uniqueEmail("nobody"));
  await page.fill(visible('main input[name="password"]'), "whatever123");
  await page.click(visible("main button:has-text('Zaloguj się')"));
  await expect(page.getByText("Nieprawidłowy email lub hasło")).toBeVisible();
});

test("forgot password answers the same for unknown e-mails", async ({ page }) => {
  await page.goto("/pl/account/forgot");
  await page.fill(visible('main input[name="email"]'), uniqueEmail("unknown"));
  await page.click(visible("main button:has-text('Wyślij link')"));
  await expect(page.getByText("Jeśli konto z tym adresem istnieje")).toBeVisible();
});
