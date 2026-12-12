import { sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";

export default function CustomersPage(props: PageProps<"/admin/customers">) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Покупатели</h1>
      <p className="text-sm text-zinc-500">Аккаунты покупателей. Заказать можно и без аккаунта, такие заказы видны только в разделе «Заказы».</p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><List {...props} /></Suspense>
    </div>
  );
}

async function List({ searchParams }: PageProps<"/admin/customers">) {
  const q = String((await searchParams).q ?? "").trim().slice(0, 100);
  const like = `%${q}%`;
  const rows = (await db.execute(sql`
    select c.id, c.email, c.full_name as "fullName", c.company_name as "companyName", c.created_at as "createdAt",
      c.locked_until > now() as locked,
      (select count(*)::int from orders o where o.customer_id = c.id) as orders,
      (select coalesce(sum(o.total_pln), 0)::text from orders o where o.customer_id = c.id and o.status not in ('cancelled', 'refunded')) as total
    from customers c
    ${q ? sql`where c.email ilike ${like} or c.full_name ilike ${like} or c.company_name ilike ${like} or c.nip ilike ${like}` : sql``}
    order by c.created_at desc limit 200`)).rows as { id: number; email: string; fullName: string; companyName: string | null; createdAt: string; locked: boolean; orders: number; total: string }[];
  return (
    <div className="space-y-3">
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="email, имя, компания, NIP" className="w-80 rounded border border-zinc-300 bg-white px-2 py-1.5 text-sm" />
        <button className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white">Найти</button>
      </form>
      {rows.length === 0 ? <p className="text-sm text-zinc-500">Покупателей нет.</p> : (
        <div className="overflow-x-auto"><table className="w-full bg-white text-sm">
          <thead className="text-left text-zinc-500"><tr><th className="p-2">Email</th><th className="p-2">Имя</th><th className="p-2">Компания</th><th className="p-2">Заказов</th><th className="p-2">Сумма, PLN</th><th className="p-2">Создан</th></tr></thead>
          <tbody className="divide-y divide-zinc-200">
            {rows.map((c) => (
              <tr key={c.id}>
                <td className="p-2"><Link href={`/admin/customers/${c.id}`} className="text-blue-700 underline">{c.email}</Link>{c.locked && <span className="ml-2 text-xs text-red-700">заблокирован</span>}</td>
                <td className="p-2">{c.fullName}</td>
                <td className="p-2">{c.companyName}</td>
                <td className="p-2">{c.orders}</td>
                <td className="p-2">{Number(c.total).toFixed(2)}</td>
                <td className="p-2">{new Date(c.createdAt).toISOString().slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </div>
  );
}
