import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { ORDER_STATUS_LABELS } from "@/lib/admin/labels";

export default function OrdersPage(props: PageProps<"/admin/orders">) {
  return <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><Orders {...props} /></Suspense>;
}

async function Orders({ searchParams }: PageProps<"/admin/orders">) {
  const st = (await searchParams).status;
  const status = typeof st === "string" && st in ORDER_STATUS_LABELS ? (st as (typeof s.orderStatus.enumValues)[number]) : undefined;
  const orders = await db.select().from(s.orders).where(status ? eq(s.orders.status, status) : undefined).orderBy(desc(s.orders.createdAt)).limit(200);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Заказы</h1>
      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/admin/orders" className={!status ? "font-semibold" : "text-zinc-500 underline"}>Все</Link>
        {Object.entries(ORDER_STATUS_LABELS).map(([k, l]) => (
          <Link key={k} href={`/admin/orders?status=${k}`} className={status === k ? "font-semibold" : "text-zinc-500 underline"}>{l}</Link>
        ))}
      </div>
      <div className="overflow-x-auto rounded border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-zinc-100 text-left text-xs uppercase text-zinc-500">
            <tr><th className="p-2">Номер</th><th className="p-2">Дата</th><th className="p-2">Клиент</th><th className="p-2">Доставка</th><th className="p-2">Статус</th><th className="p-2 text-right">Сумма</th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-t border-zinc-100">
                <td className="p-2 font-mono"><Link href={`/admin/orders/${o.id}`} className="text-blue-700 hover:underline">{o.number}</Link></td>
                <td className="p-2">{o.createdAt.toLocaleString("ru-RU", { timeZone: "Europe/Warsaw" })}</td>
                <td className="p-2">{o.fullName}<div className="text-xs text-zinc-500">{o.email}</div></td>
                <td className="p-2">{o.deliveryMethod}</td>
                <td className="p-2">{ORDER_STATUS_LABELS[o.status]}</td>
                <td className="p-2 text-right font-medium">{o.totalPln} PLN</td>
              </tr>
            ))}
            {orders.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-zinc-500">Заказов нет</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
