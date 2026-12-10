import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { setOrderStatus } from "../../actions";
import { db } from "@/db";
import * as s from "@/db/schema";
import { MAIL_KIND_LABELS, MAIL_STATUS_LABELS, ORDER_STATUS_LABELS } from "@/lib/admin/labels";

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
      <h1 className="text-xl font-semibold">Заказ <span className="font-mono">{o.number}</span></h1>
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
            <label className="flex items-center gap-1.5 text-xs text-zinc-600"><input type="checkbox" name="notify" value="yes" defaultChecked /> Уведомить покупателя письмом</label>
          </form>
          <p className="mt-2 text-zinc-500">Оплата: {o.paymentProvider}{o.paidAt ? `, оплачен ${o.paidAt.toLocaleString("ru-RU")}` : ", не подключена"}</p>
        </section>
      </div>
      <Mails orderId={o.id} />
      <table className="w-full rounded border border-zinc-200 bg-white text-sm">
        <thead className="bg-zinc-100 text-left text-xs uppercase text-zinc-500"><tr><th className="p-2">SKU</th><th className="p-2">Товар</th><th className="p-2 text-right">Цена</th><th className="p-2 text-right">Кол-во</th></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id} className="border-t border-zinc-100">
              <td className="p-2 font-mono">{i.productId ? <Link href={`/admin/products/${i.productId}`} className="text-blue-700 hover:underline">{i.sku}</Link> : i.sku}</td>
              <td className="p-2">{i.name}</td><td className="p-2 text-right">{i.unitPricePln}</td><td className="p-2 text-right">{i.quantity}</td>
            </tr>
          ))}
          <tr className="border-t font-semibold"><td colSpan={2} className="p-2">Итого (товары {o.subtotalPln} + доставка {o.deliveryCostPln})</td><td colSpan={2} className="p-2 text-right">{o.totalPln} PLN</td></tr>
        </tbody>
      </table>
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
