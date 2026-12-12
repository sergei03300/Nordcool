import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import * as s from "@/db/schema";

// Customer sign-in sessions: a random token in an httpOnly cookie, only its SHA-256 in the database.
export const SESSION_COOKIE = "nc_session";
const SESSION_DAYS = 30;

export const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Starts a session (server actions only) and sets the cookie. */
export async function startSession(customerId: number): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await db.insert(s.customerSessions).values({ tokenHash: tokenHash(token), customerId, expiresAt });
  // Opportunistic cleanup of expired sessions.
  await db.delete(s.customerSessions).where(lt(s.customerSessions.expiresAt, new Date()));
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

/** Ends the current session (server actions only). */
export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(s.customerSessions).where(eq(s.customerSessions.tokenHash, tokenHash(token)));
  jar.delete(SESSION_COOKIE);
}

/** Ends every session of a customer, e.g. after a password change or an admin reset. */
export async function endAllSessions(customerId: number): Promise<void> {
  await db.delete(s.customerSessions).where(eq(s.customerSessions.customerId, customerId));
}

export type Customer = typeof s.customers.$inferSelect;

/** The signed-in customer, or null. Reads cookies, so callers must be dynamic (inside Suspense). */
export async function currentCustomer(): Promise<Customer | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const [row] = await db
    .select({ customer: s.customers })
    .from(s.customerSessions)
    .innerJoin(s.customers, eq(s.customers.id, s.customerSessions.customerId))
    .where(and(eq(s.customerSessions.tokenHash, tokenHash(token)), gt(s.customerSessions.expiresAt, sql`now()`)));
  return row?.customer ?? null;
}
