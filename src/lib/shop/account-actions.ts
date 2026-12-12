"use server";

import { randomBytes } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { db } from "@/db";
import * as s from "@/db/schema";
import { isShopLocale, type ShopLocale } from "@/i18n/config";
import { DUMMY_HASH, hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { currentCustomer, endAllSessions, endSession, startSession, tokenHash } from "@/lib/auth/session";
import { deliverPending, enqueueMail } from "@/lib/mail/outbox";
import { passwordResetMail, welcomeMail } from "@/lib/mail/templates";
import { SITE_URL } from "@/lib/site";
import { safeNextPath } from "./account-paths";
import { EMAIL_RE, POSTCODE_PL_RE } from "./orders";

// Errors are dictionary keys (t.account.errors.*); the forms translate them.
export interface AccountState { ok: boolean; error?: string; field?: string }

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

const str = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const loc = (fd: FormData): ShopLocale => { const l = str(fd, "locale"); return isShopLocale(l) ? l : "pl"; };

const REGISTRATIONS_PER_HOUR = 60;

export async function register(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const locale = loc(fd);
  const email = str(fd, "email", 254).toLowerCase();
  const fullName = str(fd, "fullName");
  const password = String(fd.get("password") ?? "");
  if (!EMAIL_RE.test(email)) return { ok: false, error: "email", field: "email" };
  if (!fullName) return { ok: false, error: "fullName", field: "fullName" };
  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem, field: "password" };
  if (password !== String(fd.get("password2") ?? "")) return { ok: false, error: "mismatch", field: "password2" };
  if (fd.get("acceptPrivacy") !== "yes") return { ok: false, error: "privacy", field: "acceptPrivacy" };
  // Brake against scripted sign-ups (each sends a welcome e-mail to the given address).
  const [{ n: recent }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.customers).where(gt(s.customers.createdAt, new Date(Date.now() - 3600_000)));
  if (recent >= REGISTRATIONS_PER_HOUR) return { ok: false, error: "busy" };

  const passwordHash = await hashPassword(password);
  const [created] = await db.insert(s.customers).values({ email, fullName, passwordHash, locale })
    .onConflictDoNothing({ target: s.customers.email }).returning({ id: s.customers.id });
  if (!created) return { ok: false, error: "exists", field: "email" };
  await enqueueMail(db, { kind: "welcome", to: email, mail: welcomeMail({ locale, fullName, accountUrl: `${SITE_URL}/${locale}/account` }) });
  after(() => deliverPending().catch((e) => console.error("mail delivery failed", e)));
  await startSession(created.id);
  redirect(safeNextPath(locale, str(fd, "next")) ?? `/${locale}/account`);
}

export async function login(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const locale = loc(fd);
  const email = str(fd, "email", 254).toLowerCase();
  const password = String(fd.get("password") ?? "").slice(0, 200);
  const [c] = email ? await db.select().from(s.customers).where(eq(s.customers.email, email)) : [];
  if (c?.lockedUntil && c.lockedUntil > new Date()) return { ok: false, error: "locked" };
  const valid = await verifyPassword(password, c?.passwordHash ?? DUMMY_HASH);
  if (!c || !valid) {
    if (c) {
      const failed = c.failedLogins + 1;
      await db.update(s.customers).set(failed >= MAX_FAILED
        ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
        : { failedLogins: failed }).where(eq(s.customers.id, c.id));
    }
    return { ok: false, error: "invalid" };
  }
  if (c.failedLogins || c.lockedUntil) await db.update(s.customers).set({ failedLogins: 0, lockedUntil: null }).where(eq(s.customers.id, c.id));
  await startSession(c.id);
  redirect(safeNextPath(locale, str(fd, "next")) ?? `/${locale}/account`);
}

export async function logout(fd: FormData) {
  await endSession();
  redirect(`/${loc(fd)}`);
}

async function requireCustomer() {
  const c = await currentCustomer();
  if (!c) throw new Error("Not signed in");
  return c;
}

export async function updateProfile(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const c = await requireCustomer();
  const fullName = str(fd, "fullName");
  const nip = str(fd, "nip", 20).replace(/[\s-]/g, "");
  const postcode = str(fd, "postcode", 10);
  if (!fullName) return { ok: false, error: "fullName", field: "fullName" };
  if (nip && !/^\d{10}$/.test(nip)) return { ok: false, error: "nip", field: "nip" };
  if (postcode && !POSTCODE_PL_RE.test(postcode)) return { ok: false, error: "postcode", field: "postcode" };
  const address = Object.fromEntries(
    ([["street", str(fd, "street")], ["postcode", postcode], ["city", str(fd, "city")], ["lockerId", str(fd, "lockerId", 12).toUpperCase()]] as const)
      .filter(([, v]) => v),
  );
  await db.update(s.customers).set({
    fullName, phone: str(fd, "phone", 32) || null, companyName: str(fd, "companyName") || null, nip: nip || null, address, locale: loc(fd),
  }).where(eq(s.customers.id, c.id));
  return { ok: true };
}

export async function changePassword(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const c = await requireCustomer();
  if (!(await verifyPassword(String(fd.get("currentPassword") ?? ""), c.passwordHash))) return { ok: false, error: "wrongPassword", field: "currentPassword" };
  const next = String(fd.get("newPassword") ?? "");
  const problem = passwordProblem(next);
  if (problem) return { ok: false, error: problem, field: "newPassword" };
  await db.update(s.customers).set({ passwordHash: await hashPassword(next) }).where(eq(s.customers.id, c.id));
  await endAllSessions(c.id);
  await startSession(c.id);
  return { ok: true };
}

export async function deleteAccount(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const c = await requireCustomer();
  if (!(await verifyPassword(String(fd.get("currentPassword") ?? ""), c.passwordHash))) return { ok: false, error: "wrongPassword", field: "currentPassword" };
  await endSession();
  // Orders stay for accounting; their customer_id becomes null (FK on delete set null).
  await db.delete(s.customers).where(eq(s.customers.id, c.id));
  redirect(`/${loc(fd)}`);
}

const RESET_MINUTES = 60;
const RESETS_PER_HOUR = 3;

/** Always answers the same way, so the form does not reveal which e-mails have accounts. */
export async function requestPasswordReset(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const locale = loc(fd);
  const email = str(fd, "email", 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "email", field: "email" };
  const [c] = await db.select().from(s.customers).where(eq(s.customers.email, email));
  if (c) {
    const recent = await db.select({ n: sql<number>`count(*)::int` }).from(s.passwordResets)
      .where(and(eq(s.passwordResets.customerId, c.id), gt(s.passwordResets.createdAt, new Date(Date.now() - 3600_000))));
    if ((recent[0]?.n ?? 0) < RESETS_PER_HOUR) {
      const token = randomBytes(32).toString("base64url");
      await db.insert(s.passwordResets).values({ tokenHash: tokenHash(token), customerId: c.id, expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) });
      const mailLocale = c.locale === "ru" || c.locale === "pl" ? c.locale : locale;
      await enqueueMail(db, {
        kind: "password_reset", to: c.email,
        mail: passwordResetMail({ locale: mailLocale, fullName: c.fullName, resetUrl: `${SITE_URL}/${mailLocale}/account/reset?token=${token}` }),
      });
      after(() => deliverPending().catch((e) => console.error("mail delivery failed", e)));
    }
  }
  return { ok: true };
}

export async function resetPassword(_prev: AccountState, fd: FormData): Promise<AccountState> {
  const locale = loc(fd);
  const token = str(fd, "token", 100);
  const password = String(fd.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem, field: "password" };
  if (password !== String(fd.get("password2") ?? "")) return { ok: false, error: "mismatch", field: "password2" };
  const hash = tokenHash(token);
  // Mark the link used atomically, so it works exactly once.
  const [r] = await db.update(s.passwordResets).set({ usedAt: new Date() })
    .where(and(eq(s.passwordResets.tokenHash, hash), isNull(s.passwordResets.usedAt), gt(s.passwordResets.expiresAt, new Date())))
    .returning({ customerId: s.passwordResets.customerId });
  if (!r) return { ok: false, error: "badToken" };
  await db.update(s.customers).set({ passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null }).where(eq(s.customers.id, r.customerId));
  await endAllSessions(r.customerId);
  await startSession(r.customerId);
  redirect(`/${locale}/account`);
}
