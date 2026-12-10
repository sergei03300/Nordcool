import type { Browser, Page } from "@playwright/test";

export const OEM = "58 60524 03";

/** Admin page with Basic auth from .env. */
export async function adminPage(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({
    httpCredentials: { username: process.env.ADMIN_USER || "admin", password: process.env.ADMIN_PASSWORD || "" },
  });
  return ctx.newPage();
}

export const uniqueEmail = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

/** Previous routes stay in the DOM (hidden) after client navigation; scope to what is visible. */
export const visible = (selector: string) => `${selector}:visible`;
