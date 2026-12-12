import { SITE_NAME } from "@/lib/site";
import { desc, isNull, sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { toggleMessageHandled } from "../message-actions";

export default function MessagesPage(props: PageProps<"/admin/messages">) {
  return <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><Messages {...props} /></Suspense>;
}

async function Messages({ searchParams }: PageProps<"/admin/messages">) {
  const all = (await searchParams).all === "1";
  const [rows, [{ open }]] = await Promise.all([
    db.select().from(s.contactMessages).where(all ? undefined : isNull(s.contactMessages.handledAt)).orderBy(desc(s.contactMessages.createdAt)).limit(200),
    db.select({ open: sql<number>`count(*)::int` }).from(s.contactMessages).where(isNull(s.contactMessages.handledAt)),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Сообщения с сайта</h1>
      <div className="flex gap-3 text-sm">
        <Link href="/admin/messages" className={!all ? "font-semibold" : "text-zinc-500 underline"}>Новые ({open})</Link>
        <Link href="/admin/messages?all=1" className={all ? "font-semibold" : "text-zinc-500 underline"}>Все</Link>
      </div>
      <p className="text-xs text-zinc-500">Ответить можно прямо из письма-уведомления (ответ уйдёт покупателю) или по ссылке e-mail ниже.</p>
      <ul className="space-y-3">
        {rows.map((m) => (
          <li key={m.id} id={`m${m.id}`} className={`rounded border bg-white p-4 text-sm ${m.handledAt ? "border-zinc-200 opacity-70" : "border-amber-300"}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <b>{m.name}</b> · <a href={`mailto:${m.email}?subject=${encodeURIComponent(SITE_NAME.toUpperCase())}`} className="text-blue-700 underline">{m.email}</a>
                {m.phone && <> · {m.phone}</>}
                {m.orderNumber && <> · заказ <span className="font-mono">{m.orderNumber}</span></>}
                <span className="text-zinc-500"> · {m.locale}</span>
              </div>
              <span className="text-xs text-zinc-500">{m.createdAt.toLocaleString("ru-RU", { timeZone: "Europe/Warsaw" })}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap">{m.message}</p>
            <form action={toggleMessageHandled} className="mt-3">
              <input type="hidden" name="id" value={m.id} />
              <button className="rounded border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-100">{m.handledAt ? "Вернуть в новые" : "Отметить как обработанное"}</button>
            </form>
          </li>
        ))}
        {rows.length === 0 && <li className="rounded border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500">Сообщений нет</li>}
      </ul>
    </div>
  );
}
