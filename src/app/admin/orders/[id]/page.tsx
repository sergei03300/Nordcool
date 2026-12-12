import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { addOrderNote, setOrderStatus } from "../../actions";
import { db } from "@/db";
import * as s from "@/db/schema";
import { MAIL_KIND_LABELS, MAIL_STATUS_LABELS, ORDER_STATUS_LABELS, PAYMENT_LABELS } from "@/lib/admin/labels";

export default function OrderPage(props: PageProps<"/admin/orders/[id]">) {
  return <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><Order {...props} /></Suspense>;
}

async function Order({ params }: PageProps<"/admin/orders/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [o] = await db.select().from(s.orders).where(eq(s.orders.id, id));
  if (!o) notFound();
  const items = await db.select().from(s.orderItems).where(eq(s.orderItems.orderId, id));
  return (
    <div className="space-y-4">
      <Link href="/admin/orders" className="text-sm text-zinc-500 underline">← Все заказы</Link>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-xl font-semibold">Заказ <span className="font-mono">{o.number}</span></h1>
        <Link href={`/admin/orders/${o.id}/slip`} className="text-sm text-blue-700 underline">Лист комплектации (печать)</Link>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <section className="rounded border border-zinc-200 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold">Клиент</h2>
          <p>{o.fullName}</p><p>{o.email}</p><p>{o.phone}</p>
          {o.companyName && <p>{o.companyName}</p>}{o.nip && <p>NIP {o.nip}</p>}
          <p className="mt-2 text-zinc-500">Язык: {o.locale}</p>
          <p className="text-zinc-500">{o.customerId ? <Link href={`/admin/customers/${o.customerId}`} className="text-blue-700 underline">Аккаунт покупателя</Link> : "Без аккаунта (гость)"}</p>
        </section>
        <section className="rounded border border-zinc-200 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold">Доставка</h2>
          <p>{o.deliveryMethod} · {o.deliveryCostPln} PLN</p>
          {o.deliveryAddress && Object.entries(o.deliveryAddress).map(([k, v]) => <p key={k}>{k}: {v}</p>)}
        </section>
        <section className="rounded border border-zinc-200 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold">Статус</h2>
          <form action={setOrderStatus} className="space-y-2">
            <input type="hidden" name="id" value={o.id} />
            <div className="flex gap-2">
              <select name="status" defaultValue={o.status} className="rounded border border-zinc-300 px-2 py-1">
                {Object.entries(ORDER_STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <button className="rounded bg-zinc-900 px-3 py-1 text-white">Сохранить</button>
            </div>
            <label className="block text-xs text-zinc-600">Номер посылки (InPost)
              <input name="trackingNumber" defaultValue={o.trackingNumber ?? ""} placeholder="для статуса «Отправлен»" className="mt-1 block w-full rounded border border-zinc-300 px-2 py-1 font-mono text-sm" />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-zinc-600"><input type="checkbox" name="notify" value="yes" defaultChecked /> Уведомить покупателя письмом</label>
          </form>
          <p className="mt-2 text-zinc-500">Оплата: {PAYMENT_LABELS[o.paymentProvider] ?? o.paymentProvider}{o.paidAt ? `, оплачен ${o.paidAt.toLocaleString("ru-RU", { timeZone: "Europe/Warsaw" })}` : ", ещё не оплачен"}</p>
          {o.paymentProvider === "bank_transfer" && !o.paidAt && <p className="text-xs text-zinc-500">Когда деньги придут на счёт, поставьте статус «Оплачен».</p>}
        </section>
      </div>
      <History orderId={o.id} createdAt={o.createdAt} />
      <Mails orderId={o.id} />
      <div className="overflow-x-auto"><table className="w-full rounded border border-zinc-200 bg-white text-sm">
        <thead className="bg-zinc-100 text-left text-xs uppercase text-zinc-500"><tr><th className="p-2">SKU</th><th className="p-2">Товар</th><th className="p-2 text-right">Цена</th><th className="p-2 text-right">Кол-во</th><th className="p-2 text-right" title="Сколько штук списано со склада; остальное под заказ">Со склада</th></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id} className="border-t border-zinc-100">
              <td className="p-2 font-mono">{i.productId ? <Link href={`/admin/products/${i.productId}`} className="text-blue-700 hover:underline">{i.sku}</Link> : i.sku}</td>
              <td className="p-2">{i.name}</td><td className="p-2 text-right">{i.unitPricePln}</td><td className="p-2 text-right">{i.quantity}</td>
              <td className={`p-2 text-right ${i.stockTaken < i.quantity && !["cancelled", "refunded"].includes(o.status) ? "text-amber-700" : ""}`}>
                {i.stockTaken}{i.stockTaken < i.quantity && !["cancelled", "refunded"].includes(o.status) && <span className="block text-xs">под заказ: {i.quantity - i.stockTaken}</span>}
              </td>
            </tr>
          ))}
          <tr className="border-t font-semibold"><td colSpan={2} className="p-2">Итого (товары {o.subtotalPln} + доставка {o.deliveryCostPln})</td><td colSpan={3} className="p-2 text-right">{o.totalPln} PLN</td></tr>
        </tbody>
      </table></div>
    </div>
  );
}

async function Mails({ orderId }: { orderId: number }) {
  const mails = await db.select({ id: s.mailOutbox.id, kind: s.mailOutbox.kind, to: s.mailOutbox.toAddress, status: s.mailOutbox.status, createdAt: s.mailOutbox.createdAt })
    .from(s.mailOutbox).where(eq(s.mailOutbox.orderId, orderId)).orderBy(s.mailOutbox.id);
  if (!mails.length) return null;
  return (
    <section className="rounded border border-zinc-200 bg-white p-4 text-sm">
      <h2 className="mb-2 font-semibold">Письма по заказу</h2>
      <ul className="space-y-1">
        {mails.map((m) => (
          <li key={m.id}>
            <Link href={`/admin/mail/${m.id}`} className="text-blue-700 underline">{MAIL_KIND_LABELS[m.kind] ?? m.kind}</Link>
            {" "}→ {m.to} · {MAIL_STATUS_LABELS[m.status]} · {m.createdAt.toISOString().slice(0, 16).replace("T", " ")}
          </li>
        ))}
      </ul>
    </section>
  );
}

const fmt = (d: Date) => d.toLocaleString("ru-RU", { timeZone: "Europe/Warsaw", dateStyle: "short", timeStyle: "short" });

async function History({ orderId, createdAt }: { orderId: number; createdAt: Date }) {
  const events = await db.select().from(s.orderEvents).where(eq(s.orderEvents.orderId, orderId)).orderBy(s.orderEvents.createdAt, s.orderEvents.id);
  return (
    <section className="rounded border border-zinc-200 bg-white p-4 text-sm" data-testid="order-history">
      <h2 className="mb-2 font-semibold">История и заметки</h2>
      <ul className="space-y-1">
        <li><span className="text-zinc-500">{fmt(createdAt)}</span> · заказ оформлен</li>
        {events.map((e) => (
          <li key={e.id}>
            <span className="text-zinc-500">{fmt(e.createdAt)}</span> ·{" "}
            {e.kind === "status"
              ? <>статус: {e.fromStatus ? ORDER_STATUS_LABELS[e.fromStatus] : "—"} → <b>{e.toStatus ? ORDER_STATUS_LABELS[e.toStatus] : "—"}</b></>
              : <span className="whitespace-pre-wrap">заметка: {e.note}</span>}
          </li>
        ))}
      </ul>
      <form action={addOrderNote} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="id" value={orderId} />
        <label className="sr-only" htmlFor="order-note">Заметка</label>
        <textarea id="order-note" name="note" required maxLength={2000} rows={2} placeholder="Внутренняя заметка (покупатель её не видит): трек-номер, договорённости…" className="flex-1 rounded border border-zinc-300 px-2 py-1" />
        <button className="self-start rounded bg-zinc-900 px-3 py-1.5 text-white">Добавить</button>
      </form>
    </section>
  );
}
