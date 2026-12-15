import { sql } from "drizzle-orm";
import { Suspense } from "react";
import { AssemblyForm } from "./assembly-form";
import { deleteAssembly } from "../catalog-actions";
import { db } from "@/db";

export default function AssembliesPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Узлы</h1>
      <p className="text-sm text-zinc-500">Узлы — последний уровень дерева каталога (марка → тип → серия → модель → узел). Два уровня: например «Двигатель» → «Фильтры», «Ремни». Страница узла верхнего уровня показывает и детали вложенных узлов.</p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><List /></Suspense>
    </div>
  );
}

async function List() {
  const rows = (await db.execute(sql`
    select a.id, a.slug, a.sort_order as "sortOrder", a.parent_id as "parentId",
      max(t.name) filter (where t.locale = 'ru') as "nameRu", max(t.name) filter (where t.locale = 'pl') as "namePl",
      (select count(*)::int from products p where p.assembly_id = a.id) as count
    from assemblies a left join assembly_translations t on t.assembly_id = a.id
    group by a.id order by a.sort_order, a.id`)).rows as { id: number; slug: string; sortOrder: number; parentId: number | null; nameRu: string | null; namePl: string | null; count: number }[];
  const tops = rows.filter((a) => !a.parentId);
  const parents = tops.map((a) => ({ id: a.id, name: a.nameRu ?? a.slug }));
  // Tree order: each top node followed by its children (indented).
  const ordered = [...tops.flatMap((t) => [t, ...rows.filter((c) => c.parentId === t.id)]), ...rows.filter((a) => a.parentId && !tops.some((t) => t.id === a.parentId))];
  return (
    <div className="space-y-2">
      {ordered.map((a) => (
        <div key={a.id} className={`rounded border border-zinc-200 bg-white p-3 ${a.parentId ? "ml-6 border-l-4 border-l-zinc-300" : ""}`}>
          <AssemblyForm initial={a} parents={parents} />
          <div className="mt-2 flex items-center gap-4 text-xs text-zinc-500">
            <span>Товаров: {a.count}</span>
            <form action={deleteAssembly} className="flex items-center gap-1">
              <input type="hidden" name="id" value={a.id} />
              <label className="flex items-center gap-1"><input type="checkbox" name="confirm" value="yes" required /> подтверждаю</label>
              <button className="text-red-700 underline">Удалить (товары останутся без узла, вложенные узлы станут верхними)</button>
            </form>
          </div>
        </div>
      ))}
      <div className="rounded border border-dashed border-zinc-300 bg-white p-3">
        <div className="mb-2 text-sm font-semibold">Новый узел</div>
        <AssemblyForm initial={null} parents={parents} />
      </div>
    </div>
  );
}
