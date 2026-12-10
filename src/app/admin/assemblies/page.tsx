import { sql } from "drizzle-orm";
import { Suspense } from "react";
import { AssemblyForm } from "./assembly-form";
import { deleteAssembly } from "../catalog-actions";
import { db } from "@/db";

export default function AssembliesPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Узлы</h1>
      <p className="text-sm text-zinc-500">Узлы (сборочные группы) — вторая ось каталога рядом с категориями. На странице модели в магазине запчасти разложены по узлам.</p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><List /></Suspense>
    </div>
  );
}

async function List() {
  const rows = (await db.execute(sql`
    select a.id, a.slug, a.sort_order as "sortOrder",
      max(t.name) filter (where t.locale = 'ru') as "nameRu", max(t.name) filter (where t.locale = 'pl') as "namePl",
      (select count(*)::int from products p where p.assembly_id = a.id) as count
    from assemblies a left join assembly_translations t on t.assembly_id = a.id
    group by a.id order by a.sort_order, a.id`)).rows as { id: number; slug: string; sortOrder: number; nameRu: string | null; namePl: string | null; count: number }[];
  return (
    <div className="space-y-2">
      {rows.map((a) => (
        <div key={a.id} className="rounded border border-zinc-200 bg-white p-3">
          <AssemblyForm initial={a} />
          <div className="mt-2 flex items-center gap-4 text-xs text-zinc-500">
            <span>Товаров: {a.count}</span>
            <form action={deleteAssembly} className="flex items-center gap-1">
              <input type="hidden" name="id" value={a.id} />
              <label className="flex items-center gap-1"><input type="checkbox" name="confirm" value="yes" required /> подтверждаю</label>
              <button className="text-red-700 underline">Удалить (товары останутся без узла)</button>
            </form>
          </div>
        </div>
      ))}
      <div className="rounded border border-dashed border-zinc-300 bg-white p-3">
        <div className="mb-2 text-sm font-semibold">Новый узел</div>
        <AssemblyForm initial={null} />
      </div>
    </div>
  );
}
