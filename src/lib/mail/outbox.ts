import { and, asc, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { COMPANY } from "@/lib/company";
import type { Mail } from "./templates";

// Outbox: every e-mail is stored first, then sent. Without SMTP_URL e-mails stay "pending" and are
// visible in /admin/mail; they go out once a mail service is configured.
// SMTP_URL example: smtps://user:password@smtp.example.com:465   MAIL_FROM: "NORDCOOL <sklep@example.pl>"

export const MAX_ATTEMPTS = 5;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export function mailConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.SMTP_URL && env.MAIL_FROM);
}

/** Address for shop notifications about new orders. */
export function staffAddress(env: Record<string, string | undefined> = process.env): string | null {
  return env.ORDER_NOTIFY_EMAIL || COMPANY.email || null;
}

export async function enqueueMail(
  conn: Tx | typeof db,
  m: { kind: string; to: string; mail: Mail; orderId?: number | null; replyTo?: string | null },
): Promise<void> {
  await conn.insert(s.mailOutbox).values({
    kind: m.kind, toAddress: m.to, replyTo: m.replyTo ?? null, subject: m.mail.subject.slice(0, 300), text: m.mail.text, html: m.mail.html, orderId: m.orderId ?? null,
  });
}

/** Sends pending e-mails. Safe to call often; does nothing without SMTP_URL. */
export async function deliverPending(limit = 20): Promise<{ sent: number; failed: number; configured: boolean }> {
  if (!mailConfigured()) return { sent: 0, failed: 0, configured: false };
  const nodemailer = (await import("nodemailer")).default;
  const transport = nodemailer.createTransport(process.env.SMTP_URL);
  const batch = await db.select().from(s.mailOutbox)
    .where(and(eq(s.mailOutbox.status, "pending"), lt(s.mailOutbox.attempts, MAX_ATTEMPTS)))
    .orderBy(asc(s.mailOutbox.id)).limit(limit);
  let sent = 0, failed = 0;
  for (const m of batch) {
    // Claim the e-mail first so two parallel runs do not send it twice.
    const claimed = await db.update(s.mailOutbox).set({ attempts: m.attempts + 1 })
      .where(and(eq(s.mailOutbox.id, m.id), eq(s.mailOutbox.attempts, m.attempts), eq(s.mailOutbox.status, "pending")))
      .returning({ id: s.mailOutbox.id });
    if (!claimed.length) continue;
    try {
      await transport.sendMail({ from: process.env.MAIL_FROM, to: m.toAddress, replyTo: m.replyTo ?? undefined, subject: m.subject, text: m.text, html: m.html });
      await db.update(s.mailOutbox).set({ status: "sent", sentAt: new Date(), lastError: null }).where(eq(s.mailOutbox.id, m.id));
      sent++;
    } catch (e) {
      const last = m.attempts + 1 >= MAX_ATTEMPTS;
      await db.update(s.mailOutbox).set({ status: last ? "failed" : "pending", lastError: (e instanceof Error ? e.message : String(e)).slice(0, 1000) })
        .where(eq(s.mailOutbox.id, m.id));
      failed++;
    }
  }
  return { sent, failed, configured: true };
}
