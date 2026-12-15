import { desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { MAIL_KIND_LABELS, MAIL_STATUS_LABELS } from "@/lib/admin/labels";
import { mailConfigured } from "@/lib/mail/outbox";
import { sendPendingMail } from "../mail-actions";

export default function MailPage(props: PageProps<"/admin/mail">) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Письма</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><List {...props} /></Suspense>
    </div>
  );
}

const STATUSES = ["pending", "sent", "failed"] as const;

async function List({ searchParams }: PageProps<"/admin/mail">) {
  const raw = String((await searchParams).status ?? "");
  const status = (STATUSES as readonly string[]).includes(raw) ? (raw as (typeof STATUSES)[number]) : null;
  const [rows, counts] = await Promise.all([
    db.select({ id: s.mailOutbox.id, kind: s.mailOutbox.kind, to: s.mailOutbox.toAddress, subject: s.mailOutbox.subject, status: s.mailOutbox.status, createdAt: s.mailOutbox.createdAt, lastError: s.mailOutbox.lastError })
      .from(s.mailOutbox).where(status ? eq(s.mailOutbox.status, status) : undefined).orderBy(desc(s.mailOutbox.id)).limit(200),
    db.select({ status: s.mailOutbox.status, n: sql<number>`count(*)::int` }).from(s.mailOutbox).groupBy(s.mailOutbox.status),
  ]);
  const count = (st: string) => counts.find((c) => c.status === st)?.n ?? 0;
  const configured = mailConfigured();
  return (
    <div className="space-y-3">
      {configured ? (
        <form action={sendPendingMail} className="flex items-center gap-3 text-sm">
          <span>Почта подключена. Письма уходят сразу после заказа.</span>
          {count("pending") > 0 && <button className="rounded bg-zinc-900 px-3 py-1.5 text-white">Отправить ожидающие ({count("pending")})</button>}
        </form>
      ) : (
        <p className="rounded bg-amber-50 p-3 text-sm text-amber-900">
          Почтовый сервис ещё не подключён (нужны SMTP_URL и MAIL_FROM в настройках сервера). Письма сохраняются здесь и уйдут автоматически после подключения.
          Здесь можно посмотреть, как они выглядят.
        </p>
      )}
      <nav className="flex gap-3 text-sm">
        <Link href="/admin/mail" className={!status ? "font-semibold" : "text-blue-700 underline"}>Все</Link>
        {STATUSES.map((st) => (
          <Link key={st} href={`/admin/mail?status=${st}`} className={status === st ? "font-semibold" : "text-blue-700 underline"}>{MAIL_STATUS_LABELS[st]} ({count(st)})</Link>
        ))}
      </nav>
      {rows.length === 0 ? <p className="text-sm text-zinc-500">Писем нет.</p> : (
        <div className="overflow-x-auto"><table className="w-full bg-white text-sm">
          <thead className="text-left text-zinc-500"><tr><th className="p-2">Когда</th><th className="p-2">Тип</th><th className="p-2">Кому</th><th className="p-2">Тема</th><th className="p-2">Статус</th></tr></thead>
          <tbody className="divide-y divide-zinc-200">
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="p-2 whitespace-nowrap">{m.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                <td className="p-2">{MAIL_KIND_LABELS[m.kind] ?? m.kind}</td>
                <td className="p-2">{m.to}</td>
                <td className="p-2"><Link href={`/admin/mail/${m.id}`} className="text-blue-700 underline">{m.subject}</Link></td>
                <td className={`p-2 ${m.status === "failed" ? "text-red-700" : m.status === "sent" ? "text-emerald-700" : "text-zinc-600"}`} title={m.lastError ?? undefined}>{MAIL_STATUS_LABELS[m.status]}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </div>
  );
}
