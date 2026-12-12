import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { ORDER_STATUS_LABELS } from "@/lib/admin/labels";
import { unlockCustomer } from "../../customer-actions";
import { ResetPassword } from "./reset-password";

export default function CustomerPage(props: PageProps<"/admin/customers/[id]">) {
  return <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><Customer {...props} /></Suspense>;
}

async function Customer({ params }: PageProps<"/admin/customers/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [c] = await db.select().from(s.customers).where(eq(s.customers.id, id));
  if (!c) notFound();
  const orders = await db.select().from(s.orders).where(eq(s.orders.customerId, id)).orderBy(desc(s.orders.createdAt));
  const locked = c.lockedUntil && c.lockedUntil > new Date();
  return (
    <div className="space-y-4">
      <Link href="/admin/customers" className="text-sm text-zinc-500 underline">← Все покупатели</Link>
      <h1 className="text-xl font-semibold">{c.fullName} · {c.email}</h1>
      <div className="grid gap-4 md:grid-cols-3">
        <section className="space-y-1 rounded border border-zinc-200 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold">Данные</h2>
          <p>Телефон: {c.phone ?? "—"}</p>
          <p>Компания: {c.companyName ?? "—"}{c.nip && ` · NIP ${c.nip}`}</p>
          <p>Язык: {c.locale}</p>
          <p>Создан: {c.createdAt.toISOString().slice(0, 16).replace("T", " ")}</p>
        </section>
        <section className="space-y-1 rounded border border-zinc-200 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold">Адрес по умолчанию</h2>
          {Object.keys(c.address).length ? Object.entries(c.address).map(([k, v]) => <p key={k}>{k}: {v}</p>) : <p className="text-zinc-500">не указан</p>}
        </section>
        <section className="space-y-3 rounded border border-zinc-200 bg-white p-4 text-sm">
          <h2 className="font-semibold">Доступ</h2>
          {locked && (
            <form action={unlockCustomer} className="flex items-center gap-2">
              <input type="hidden" name="id" value={c.id} />
              <span className="text-red-700">Вход заблокирован после неудачных попыток</span>
              <button className="underline">Разблокировать</button>
            </form>
          )}
          <ResetPassword id={c.id} />
          <p className="text-xs text-zinc-500">Восстановление пароля по email заработает после подключения почтового сервиса.</p>
        </section>
      </div>
      <section className="rounded border border-zinc-200 bg-white p-4 text-sm">
        <h2 className="mb-2 font-semibold">Заказы ({orders.length})</h2>
        {orders.length === 0 ? <p className="text-zinc-500">Заказов нет.</p> : (
          <div className="overflow-x-auto"><table className="w-full">
            <tbody className="divide-y divide-zinc-200">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-1.5"><Link href={`/admin/orders/${o.id}`} className="font-mono text-blue-700 underline">{o.number}</Link></td>
                  <td className="py-1.5">{o.createdAt.toISOString().slice(0, 10)}</td>
                  <td className="py-1.5">{ORDER_STATUS_LABELS[o.status]}</td>
                  <td className="py-1.5 text-right">{o.totalPln} PLN</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
