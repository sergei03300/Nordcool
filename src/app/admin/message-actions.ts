"use server";

import { eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import * as s from "@/db/schema";
import { checkAdminAuth } from "@/lib/admin-auth";

export async function toggleMessageHandled(fd: FormData) {
  const h = await headers();
  if (checkAdminAuth(h.get("authorization")) !== "ok") throw new Error("Unauthorized");
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id)) return;
  await db.update(s.contactMessages)
    .set({ handledAt: sql`case when ${s.contactMessages.handledAt} is null then now() else null end` })
    .where(eq(s.contactMessages.id, id));
  refresh();
}
