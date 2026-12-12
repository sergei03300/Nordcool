"use server";

import { and, eq, gt, sql } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import * as s from "@/db/schema";
import { isShopLocale } from "@/i18n/config";
import { deliverPending, enqueueMail, staffAddress } from "@/lib/mail/outbox";
import { contactStaffMail } from "@/lib/mail/templates";
import { SITE_URL } from "@/lib/site";
import { EMAIL_RE } from "./orders";

export type ContactState = { ok: boolean; errors?: string[] };

const PER_EMAIL_PER_HOUR = 3;
const PER_HOUR_TOTAL = 60; // simple brake against floods; real traffic is far below

export async function sendContactMessage(_prev: ContactState, fd: FormData): Promise<ContactState> {
  const str = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  // Honeypot: people never see this field; bots fill it. Pretend success.
  if (str("website", 200)) return { ok: true };
  const locale = isShopLocale(str("locale", 5)) ? (str("locale", 5) as "pl" | "ru") : "pl";
  const name = str("name", 200), email = str("email", 254).toLowerCase(), phone = str("phone", 32), message = str("message", 5000);
  const orderNumber = str("orderNumber", 32).toUpperCase();
  const errors: string[] = [];
  if (!name) errors.push("name");
  if (!EMAIL_RE.test(email)) errors.push("email");
  if (message.length < 10) errors.push("message");
  if (fd.get("privacy") !== "yes") errors.push("privacy");
  if (errors.length) return { ok: false, errors };

  const hourAgo = new Date(Date.now() - 3600_000);
  const [[mine], [all]] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(s.contactMessages).where(and(eq(s.contactMessages.email, email), gt(s.contactMessages.createdAt, hourAgo))),
    db.select({ n: sql<number>`count(*)::int` }).from(s.contactMessages).where(gt(s.contactMessages.createdAt, hourAgo)),
  ]);
  if (mine.n >= PER_EMAIL_PER_HOUR || all.n >= PER_HOUR_TOTAL) return { ok: false, errors: ["tooMany"] };

  await db.transaction(async (tx) => {
    const [m] = await tx.insert(s.contactMessages).values({
      locale, name, email, phone: phone || null, orderNumber: orderNumber || null, message,
    }).returning({ id: s.contactMessages.id });
    const staff = staffAddress();
    if (staff) {
      await enqueueMail(tx, {
        kind: "contact", to: staff, replyTo: email,
        mail: contactStaffMail({ name, email, phone: phone || null, orderNumber: orderNumber || null, message, locale, adminUrl: `${SITE_URL}/admin/messages#m${m.id}` }),
      });
    }
  });
  after(() => deliverPending().catch((e) => console.error("mail delivery failed", e)));
  return { ok: true };
}
