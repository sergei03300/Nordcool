import { sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import { deleteSeries, deleteUnitType } from "../catalog-actions";
import { MakeForm, SeriesForm, TypeForm } from "./tree-forms";

// Catalog tree settings: makes (top level of the shop), unit types and series. Models: /admin/models; nodes: /admin/assemblies.
export default function TreePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Марки и серии</h1>
        <p className="text-sm text-zinc-500">
          Дерево каталога: марка → тип установки → серия → <Link href="/admin/models" className="underline">модель</Link> → <Link href="/admin/assemblies" className="underline">узел</Link>.
          Адреса страниц собираются из slug: /pl/thermo-king/trailer/slxi/slxi-300/compressor. Смена slug меняет адрес страницы.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><Tree /></Suspense>
    </div>
  );
}

async function Tree() {
  const q = async <T,>(query: ReturnType<typeof sql>) => (await db.execute(query)).rows as T[];
  const [makes, types, series] = await Promise.all([
    q<{ id: number; name: string; slug: string; sortOrder: number; isActive: boolean }>(sql`
      select id, name, slug, sort_order as "sortOrder", is_active as "isActive" from unit_makes order by sort_order, id`),
    q<{ id: number; slug: string; sortOrder: number; nameRu: string | null; namePl: string | null; series: number }>(sql`
      select t.id, t.slug, t.sort_order as "sortOrder",
        max(tr.name) filter (where tr.locale = 'ru') as "nameRu", max(tr.name) filter (where tr.locale = 'pl') as "namePl",
        (select count(*)::int from unit_series s where s.type_id = t.id) as series
      from unit_types t left join unit_type_translations tr on tr.type_id = t.id group by t.id order by t.sort_order, t.id`),
    q<{ id: number; makeId: number; typeId: number; name: string; slug: string; sortOrder: number; isActive: boolean; models: number; parts: number }>(sql`
      select s.id, s.make_id as "makeId", s.type_id as "typeId", s.name, s.slug, s.sort_order as "sortOrder", s.is_active as "isActive",
        (select count(*)::int from equipment_models m where m.series_id = s.id) as models,
        (select count(distinct pc.product_id)::int from product_compatibility pc join equipment_models m on m.id = pc.equipment_model_id where m.series_id = s.id) as parts
      from unit_series s join unit_types t on t.id = s.type_id order by s.make_id, t.sort_order, s.sort_order, s.id`),
  ]);
  const makeOpts = makes.map((m) => ({ id: m.id, name: m.name }));
  const typeOpts = types.map((t) => ({ id: t.id, name: t.nameRu ?? t.slug }));
  return (
    <>
      <section className="space-y-2">
        <h2 className="font-semibold">Марки</h2>
        {makes.map((m) => <div key={m.id} className="rounded border border-zinc-200 bg-white p-3"><MakeForm initial={m} /></div>)}
        <details className="rounded border border-dashed border-zinc-300 bg-white p-3">
          <summary className="cursor-pointer text-sm font-semibold">Новая марка</summary>
          <div className="mt-2"><MakeForm initial={null} /></div>
        </details>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Типы установок</h2>
        {types.map((t) => (
          <div key={t.id} className="rounded border border-zinc-200 bg-white p-3">
            <TypeForm initial={t} />
            <div className="mt-2 flex items-center gap-4 text-xs text-zinc-500">
              <span>Серий: {t.series}</span>
              {t.series === 0 && (
                <form action={deleteUnitType} className="flex items-center gap-1">
                  <input type="hidden" name="id" value={t.id} />
                  <label className="flex items-center gap-1"><input type="checkbox" name="confirm" value="yes" required /> подтверждаю</label>
                  <button className="text-red-700 underline">Удалить</button>
                </form>
              )}
            </div>
          </div>
        ))}
        <details className="rounded border border-dashed border-zinc-300 bg-white p-3">
          <summary className="cursor-pointer text-sm font-semibold">Новый тип установки</summary>
          <div className="mt-2"><TypeForm initial={null} /></div>
        </details>
      </section>

      {makes.map((mk) => (
        <section key={mk.id} className="space-y-2">
          <h2 className="font-semibold">Серии {mk.name}</h2>
          {series.filter((s) => s.makeId === mk.id).map((s) => (
            <div key={s.id} className="rounded border border-zinc-200 bg-white p-3" data-testid="series-row">
              <SeriesForm initial={s} makes={makeOpts} types={typeOpts} />
              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-zinc-500">
                <Link href={`/admin/models?series=${s.id}`} className="underline">Моделей: {s.models}</Link>
                <span>Деталей: {s.parts}</span>
                <form action={deleteSeries} className="flex items-center gap-1">
                  <input type="hidden" name="id" value={s.id} />
                  <label className="flex items-center gap-1"><input type="checkbox" name="confirm" value="yes" required /> подтверждаю</label>
                  <button className="text-red-700 underline">Удалить (модели останутся без серии)</button>
                </form>
              </div>
            </div>
          ))}
          <details className="rounded border border-dashed border-zinc-300 bg-white p-3">
            <summary className="cursor-pointer text-sm font-semibold">Новая серия {mk.name}</summary>
            <div className="mt-2"><SeriesForm initial={null} makes={makeOpts} types={typeOpts} makeId={mk.id} /></div>
          </details>
        </section>
      ))}
    </>
  );
}
