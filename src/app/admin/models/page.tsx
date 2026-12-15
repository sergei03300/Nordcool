import { sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { ModelForm } from "./model-form";
import { deleteModel, mergeModel } from "../catalog-actions";
import { db } from "@/db";
import { listSeriesOptions } from "@/lib/admin/products";

export default function ModelsPage({ searchParams }: PageProps<"/admin/models">) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Модели техники</h1>
      <p className="text-sm text-zinc-500">
        Модель стоит в серии (<Link href="/admin/tree" className="underline">Марки и серии</Link>) и получает страницу в каталоге.
        Модели без серии в магазине не видны. «Объединить» переносит все товары на другую модель и удаляет дубль.
      </p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><List searchParams={searchParams} /></Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: PageProps<"/admin/models">["searchParams"] }) {
  const only = Number((await searchParams).series) || null;
  const [rows, series] = await Promise.all([
    db.execute(sql`
      select m.id, m.make, m.model_name as "modelName", m.series_id as "seriesId", m.slug, m.sort_order as "sortOrder",
        m.year_from as "yearFrom", m.year_to as "yearTo",
        coalesce(mk.name || ' · ' || s.name, m.make || ' · без серии') as "group",
        case when s.id is not null then '/pl/' || mk.slug || '/' || ut.slug || '/' || s.slug || '/' || m.slug end as path,
        (select count(*)::int from product_compatibility pc where pc.equipment_model_id = m.id) as count
      from equipment_models m left join unit_series s on s.id = m.series_id left join unit_makes mk on mk.id = s.make_id
      left join unit_types ut on ut.id = s.type_id
      ${only ? sql`where m.series_id = ${only}` : sql``}
      order by (s.id is null) desc, mk.sort_order, ut.sort_order, s.sort_order, m.sort_order, m.model_name`),
    listSeriesOptions(),
  ]);
  const list = rows.rows as {
    id: number; make: string; modelName: string; seriesId: number | null; slug: string | null; sortOrder: number;
    yearFrom: number | null; yearTo: number | null; group: string; path: string | null; count: number }[];
  const groups = [...new Set(list.map((m) => m.group))];
  return (
    <div className="space-y-5">
      {only && <Link href="/admin/models" className="text-sm underline">← Все модели</Link>}
      <div className="rounded border border-dashed border-zinc-300 bg-white p-3">
        <div className="mb-2 text-sm font-semibold">Новая модель</div>
        <ModelForm initial={null} series={series} seriesId={only ?? undefined} />
      </div>
      {groups.map((g) => (
        <section key={g} className="space-y-2">
          <h2 className={`font-semibold ${g.endsWith("без серии") ? "text-amber-700" : ""}`}>{g}</h2>
          {list.filter((m) => m.group === g).map((m) => (
            <div key={m.id} className="rounded border border-zinc-200 bg-white p-3" data-testid="model-row">
              <ModelForm initial={m} series={series} />
              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-zinc-500">
                {m.path ? <a href={m.path} className="underline">Товаров: {m.count} · в магазине ↗</a> : <span>Товаров: {m.count} · не в каталоге</span>}
                <Link href={`/admin?model=${m.id}`} className="underline">товары в админке</Link>
                <form action={mergeModel} className="flex min-w-0 max-w-full flex-wrap items-center gap-1">
                  <input type="hidden" name="id" value={m.id} />
                  <select name="into" className="min-w-0 max-w-full rounded border border-zinc-300 px-1 py-0.5">
                    {list.filter((o) => o.id !== m.id).map((o) => <option key={o.id} value={o.id}>{o.make} {o.modelName}</option>)}
                  </select>
                  <button className="underline">Объединить в выбранную</button>
                </form>
                <form action={deleteModel} className="flex items-center gap-1">
                  <input type="hidden" name="id" value={m.id} />
                  <label className="flex items-center gap-1"><input type="checkbox" name="confirm" value="yes" required /> подтверждаю</label>
                  <button className="text-red-700 underline">Удалить</button>
                </form>
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
