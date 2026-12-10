"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import * as s from "@/db/schema";
import { checkAdminAuth } from "@/lib/admin-auth";
import { deliverPending } from "@/lib/mail/outbox";

async function requireAdmin() {
  if (checkAdminAuth((await headers()).get("authorization")) !== "ok") throw new Error("Unauthorized");
}

export async function sendPendingMail() {
  await requireAdmin();
  await deliverPending(100);
  refresh();
}

/** Puts a failed e-mail back in the queue. */
export async function retryMail(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id)) return;
  await db.update(s.mailOutbox).set({ status: "pending", attempts: 0, lastError: null }).where(eq(s.mailOutbox.id, id));
  await deliverPending(10);
  refresh();
}
