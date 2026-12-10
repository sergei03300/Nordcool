import { sql } from "drizzle-orm";
import { Suspense } from "react";
import { CategoryForm } from "./category-form";
import { deleteCategory } from "../catalog-actions";
import { db } from "@/db";

export default function CategoriesPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Категории</h1>
      <p className="text-sm text-zinc-500">Названия показываются в магазине на соответствующем языке. Скрытая категория не видна в магазине, товары в ней остаются.</p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><List /></Suspense>
    </div>
  );
}

async function List() {
  const rows = (await db.execute(sql`
    select c.id, c.slug, c.sort_order as "sortOrder", c.is_active as "isActive",
      max(t.name) filter (where t.locale = 'ru') as "nameRu", max(t.name) filter (where t.locale = 'pl') as "namePl",
      max(t.description) filter (where t.locale = 'ru') as "descRu", max(t.description) filter (where t.locale = 'pl') as "descPl",
      (select count(*)::int from products p where p.category_id = c.id) as count
    from categories c left join category_translations t on t.category_id = c.id
    group by c.id order by c.sort_order, c.id`)).rows as {
      id: number; slug: string; sortOrder: number; isActive: boolean; nameRu: string | null; namePl: string | null;
      descRu: string | null; descPl: string | null; count: number }[];
  return (
    <div className="space-y-3">
      {rows.map((c) => (
        <div key={c.id} className="rounded border border-zinc-200 bg-white p-3">
          <CategoryForm initial={c} />
          <div className="mt-2 flex items-center gap-4 text-xs text-zinc-500">
            <a href={`/admin?category=${c.slug}`} className="underline">Товаров: {c.count}</a>
            <a href={`/pl/c/${c.slug}`} className="underline">В магазине ↗</a>
            {c.count === 0 && (
              <form action={deleteCategory}><input type="hidden" name="id" value={c.id} /><button className="text-red-700 underline">Удалить пустую категорию</button></form>
            )}
          </div>
        </div>
      ))}
      <div className="rounded border border-dashed border-zinc-300 bg-white p-3">
        <div className="mb-2 text-sm font-semibold">Новая категория</div>
        <CategoryForm initial={null} />
      </div>
    </div>
  );
}
