"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import * as s from "@/db/schema";
import { checkAdminAuth } from "@/lib/admin-auth";
import { hashPassword, temporaryPassword } from "@/lib/auth/password";
import { endAllSessions } from "@/lib/auth/session";

async function requireAdmin() {
  if (checkAdminAuth((await headers()).get("authorization")) !== "ok") throw new Error("Unauthorized");
}

export interface ResetState { password?: string }

/** Sets a temporary password (shown once to the admin) and signs the customer out everywhere. */
export async function resetCustomerPassword(id: number): Promise<ResetState> {
  await requireAdmin();
  const password = temporaryPassword();
  await db.update(s.customers).set({ passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null }).where(eq(s.customers.id, id));
  await endAllSessions(id);
  refresh();
  return { password };
}

export async function unlockCustomer(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id)) return;
  await db.update(s.customers).set({ failedLogins: 0, lockedUntil: null }).where(eq(s.customers.id, id));
  refresh();
}
