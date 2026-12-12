import { sql } from "drizzle-orm";
import { Suspense } from "react";
import { ModelForm } from "./model-form";
import { deleteModel, mergeModel } from "../catalog-actions";
import { db } from "@/db";

export default function ModelsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Модели техники</h1>
      <p className="text-sm text-zinc-500">Модели используются для совместимости товаров и подбора в магазине. «Объединить» переносит все товары на другую модель и удаляет дубль.</p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><List /></Suspense>
    </div>
  );
}

async function List() {
  const rows = (await db.execute(sql`
    select m.id, m.make, m.model_name as "modelName", m.series, m.year_from as "yearFrom", m.year_to as "yearTo",
      (select count(*)::int from product_compatibility pc where pc.equipment_model_id = m.id) as count
    from equipment_models m order by m.make, m.model_name`)).rows as {
      id: number; make: string; modelName: string; series: string | null; yearFrom: number | null; yearTo: number | null; count: number }[];
  return (
    <div className="space-y-2">
      {rows.map((m) => (
        <div key={m.id} className="rounded border border-zinc-200 bg-white p-3">
          <ModelForm initial={m} />
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-zinc-500">
            <a href={`/pl/models/${m.id}`} className="underline">Товаров: {m.count} · в магазине ↗</a>
            <form action={mergeModel} className="flex min-w-0 max-w-full flex-wrap items-center gap-1">
              <input type="hidden" name="id" value={m.id} />
              <select name="into" className="min-w-0 max-w-full rounded border border-zinc-300 px-1 py-0.5">
                {rows.filter((o) => o.id !== m.id).map((o) => <option key={o.id} value={o.id}>{o.make} {o.modelName}</option>)}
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
      <div className="rounded border border-dashed border-zinc-300 bg-white p-3">
        <div className="mb-2 text-sm font-semibold">Новая модель</div>
        <ModelForm initial={null} />
      </div>
    </div>
  );
}
