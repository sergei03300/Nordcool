import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { MAIL_KIND_LABELS, MAIL_STATUS_LABELS } from "@/lib/admin/labels";
import { retryMail } from "../../mail-actions";

export default function MailView(props: PageProps<"/admin/mail/[id]">) {
  return <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><View {...props} /></Suspense>;
}

async function View({ params }: PageProps<"/admin/mail/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [m] = await db.select().from(s.mailOutbox).where(eq(s.mailOutbox.id, id));
  if (!m) notFound();
  return (
    <div className="space-y-4">
      <Link href="/admin/mail" className="text-sm text-zinc-500 underline">← Все письма</Link>
      <h1 className="text-xl font-semibold">{m.subject}</h1>
      <div className="flex flex-wrap items-center gap-4 text-sm text-zinc-600">
        <span>{MAIL_KIND_LABELS[m.kind] ?? m.kind}</span>
        <span>Кому: {m.toAddress}</span>
        <span>Статус: {MAIL_STATUS_LABELS[m.status]}{m.sentAt ? ` ${m.sentAt.toISOString().slice(0, 16).replace("T", " ")}` : ""}</span>
        <span>Попыток: {m.attempts}</span>
        {m.orderId && <Link href={`/admin/orders/${m.orderId}`} className="text-blue-700 underline">Заказ</Link>}
        {m.status === "failed" && (
          <form action={retryMail}><input type="hidden" name="id" value={m.id} /><button className="underline">Отправить ещё раз</button></form>
        )}
      </div>
      {m.lastError && <p className="rounded bg-red-50 p-2 text-sm text-red-800">Ошибка: {m.lastError}</p>}
      {/* The e-mail HTML is rendered in a sandboxed frame without scripts. */}
      <iframe title="Письмо" sandbox="" srcDoc={m.html} className="h-[640px] w-full rounded border border-zinc-200 bg-white" />
      <details className="text-sm">
        <summary className="cursor-pointer text-zinc-600">Текстовая версия</summary>
        <pre className="mt-2 whitespace-pre-wrap rounded bg-white p-3 font-mono text-xs">{m.text}</pre>
      </details>
    </div>
  );
}
