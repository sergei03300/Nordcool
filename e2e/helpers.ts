import type { Browser, Page } from "@playwright/test";

export const OEM = "58 60524 03";

/** Admin page signed in through /admin-login with the password from .env (2FA is off in tests). */
export async function adminPage(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin-login?next=/admin/overview");
  await page.fill('input[name="user"]', process.env.ADMIN_USER || "admin");
  await page.fill('input[name="password"]', process.env.ADMIN_PASSWORD || "");
  await page.click("button:has-text('Войти')");
  await page.waitForURL((u) => u.pathname === "/admin/overview");
  return page;
}

export const uniqueEmail = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

/** Previous routes stay in the DOM (hidden) after client navigation; scope to what is visible. */
export const visible = (selector: string) => `${selector}:visible`;

/** Places a guest order for the OEM test part and returns its number. */
export async function placeGuestOrder(page: Page, email: string): Promise<string> {
  await page.goto(`/pl/search?q=${encodeURIComponent(OEM)}`);
  await page.locator(visible("main button:has-text('Do koszyka')")).first().click();
  await page.goto("/pl/checkout");
  await page.fill('input[name="fullName"]', "Test E2E");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="phone"]', "600100200");
  await page.fill('input[name="lockerId"]', "WAW01M");
  await page.check('input[name="acceptTerms"]');
  await page.click("button:has-text('Zamówienie z obowiązkiem zapłaty')");
  await page.waitForURL(/\/pl\/order\/NC-/);
  return page.url().split("/").pop()!;
}
