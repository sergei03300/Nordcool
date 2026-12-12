import Link from "next/link";
import { Suspense } from "react";
import { ORDER_STATUS_LABELS } from "@/lib/admin/labels";
import { listOrders, orderFilterQuery, parseOrderFilters } from "@/lib/admin/orders";

export default function OrdersPage(props: PageProps<"/admin/orders">) {
  return <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><Orders {...props} /></Suspense>;
}

async function Orders({ searchParams }: PageProps<"/admin/orders">) {
  const f = parseOrderFilters(await searchParams);
  const { rows: orders, total, sum, byStatus, pages } = await listOrders(f);
  const allCount = Object.values(byStatus).reduce((a, b) => a + (b ?? 0), 0);
  const base = { q: f.q, from: f.from, to: f.to };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-xl font-semibold">Заказы</h1>
        <a href={`/admin/orders/export${orderFilterQuery({ ...f, page: 1 })}`} className="text-sm text-blue-700 underline">Скачать CSV (с учётом фильтра)</a>
      </div>
      <form className="flex flex-wrap items-end gap-2 text-sm" role="search">
        {f.status && <input type="hidden" name="status" value={f.status} />}
        <label className="flex flex-col">
          <span className="text-xs text-zinc-500">Поиск</span>
          <input name="q" defaultValue={f.q} placeholder="номер, e-mail, имя, телефон, NIP" className="w-72 rounded border border-zinc-300 px-2 py-1" />
        </label>
        <label className="flex flex-col">
          <span className="text-xs text-zinc-500">С даты</span>
          <input type="date" name="from" defaultValue={f.from} className="rounded border border-zinc-300 px-2 py-1" />
        </label>
        <label className="flex flex-col">
          <span className="text-xs text-zinc-500">По дату</span>
          <input type="date" name="to" defaultValue={f.to} className="rounded border border-zinc-300 px-2 py-1" />
        </label>
        <button className="rounded bg-zinc-800 px-3 py-1.5 text-white">Найти</button>
        {(f.q || f.from || f.to) && <Link href={`/admin/orders${orderFilterQuery({ status: f.status })}`} className="py-1.5 text-zinc-500 underline">Сбросить</Link>}
      </form>
      <div className="flex flex-wrap gap-3 text-sm">
        <Link href={`/admin/orders${orderFilterQuery(base)}`} className={!f.status ? "font-semibold" : "text-zinc-500 underline"}>Все ({allCount})</Link>
        {Object.entries(ORDER_STATUS_LABELS).map(([k, l]) => (
          <Link key={k} href={`/admin/orders${orderFilterQuery({ ...base, status: k as typeof f.status })}`} className={f.status === k ? "font-semibold" : "text-zinc-500 underline"}>
            {l} ({byStatus[k as keyof typeof byStatus] ?? 0})
          </Link>
        ))}
      </div>
      <p className="text-sm text-zinc-500" data-testid="orders-summary">Найдено: {total}, на сумму {sum} PLN</p>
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
                <td className="p-2">{o.fullName}{o.companyName && <span className="text-zinc-500"> · {o.companyName}</span>}<div className="text-xs text-zinc-500">{o.email}{o.phone && ` · ${o.phone}`}</div></td>
                <td className="p-2">{o.deliveryMethod}</td>
                <td className="p-2">{ORDER_STATUS_LABELS[o.status]}</td>
                <td className="p-2 text-right font-medium">{o.totalPln} PLN</td>
              </tr>
            ))}
            {orders.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-zinc-500">Заказов нет</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Страницы" className="flex items-center gap-3 text-sm">
          {f.page > 1 && <Link href={`/admin/orders${orderFilterQuery({ ...f, page: f.page - 1 })}`} className="text-blue-700 underline">← Назад</Link>}
          <span className="text-zinc-500">Страница {f.page} из {pages}</span>
          {f.page < pages && <Link href={`/admin/orders${orderFilterQuery({ ...f, page: f.page + 1 })}`} className="text-blue-700 underline">Дальше →</Link>}
        </nav>
      )}
    </div>
  );
}
