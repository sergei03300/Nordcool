"use server";

import { eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import * as s from "@/db/schema";
import { assertAdmin } from "@/lib/admin-session";

export async function toggleMessageHandled(fd: FormData) {
  await assertAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id)) return;
  await db.update(s.contactMessages)
    .set({ handledAt: sql`case when ${s.contactMessages.handledAt} is null then now() else null end` })
    .where(eq(s.contactMessages.id, id));
  refresh();
}
