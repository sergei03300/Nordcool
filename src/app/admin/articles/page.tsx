import { sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import { STATUS_LABELS } from "@/lib/admin/labels";

export default function ArticlesPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Статьи</h1>
        <Link href="/admin/articles/new" className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white">+ Новая статья</Link>
      </div>
      <p className="text-sm text-zinc-500">Статус «В продаже» означает «опубликована». Статья показывается на тех языках, на которых у неё есть текст.</p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><List /></Suspense>
    </div>
  );
}

async function List() {
  const rows = (await db.execute(sql`
    select a.id, a.status, a.published_at as "publishedAt",
      max(t.title) filter (where t.locale = 'ru') as "titleRu", max(t.title) filter (where t.locale = 'pl') as "titlePl",
      (select count(*)::int from article_products ap where ap.article_id = a.id) as products
    from articles a left join article_translations t on t.article_id = a.id
    group by a.id order by a.id desc`)).rows as { id: number; status: string; publishedAt: Date | null; titleRu: string | null; titlePl: string | null; products: number }[];
  return (
    <div className="overflow-x-auto"><table className="w-full rounded border border-zinc-200 bg-white text-sm">
      <thead className="bg-zinc-100 text-left text-xs uppercase text-zinc-500">
        <tr><th className="p-2">Заголовок</th><th className="p-2">Языки</th><th className="p-2">Статус</th><th className="p-2">Дата</th><th className="p-2 text-right">Товаров</th></tr>
      </thead>
      <tbody>
        {rows.map((a) => (
          <tr key={a.id} className="border-t border-zinc-100">
            <td className="p-2"><Link href={`/admin/articles/${a.id}`} className="text-blue-700 hover:underline">{a.titleRu ?? a.titlePl}</Link></td>
            <td className="p-2">{[a.titleRu && "ru", a.titlePl && "pl"].filter(Boolean).join(", ")}</td>
            <td className="p-2">{a.status === "active" ? "Опубликована" : STATUS_LABELS[a.status]}</td>
            <td className="p-2">{a.publishedAt ? new Date(a.publishedAt).toLocaleDateString("ru-RU") : "—"}</td>
            <td className="p-2 text-right">{a.products}</td>
          </tr>
        ))}
        {rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-zinc-500">Статей пока нет</td></tr>}
      </tbody>
    </table></div>
  );
}
