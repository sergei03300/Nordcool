import Link from "next/link";
import { Suspense } from "react";
import { bulkUpdate, recalcAllPrices } from "./actions";
import { BulkBar } from "./bulk-bar";
import { STATUS_LABELS } from "@/lib/admin/labels";
import { countByStatus, listAssemblies, listAttributes, listEquipmentModels, listProducts, listSeriesOptions, PRODUCT_ISSUES, STATUSES } from "@/lib/admin/products";


export default function AdminProductsPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}>
      <ProductList searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function ProductList({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const sp = await searchParams;
  const filter = { q: one(sp.q), status: one(sp.status), node: one(sp.node), model: one(sp.model), issue: one(sp.issue), page: Number(one(sp.page)) || 1 };
  const [{ items, total, page, pages }, counts, assemblies, attributes, models, series] = await Promise.all([
    listProducts({ ...filter, model: Number(filter.model) || undefined }),
    countByStatus(),
    listAssemblies(),
    listAttributes(),
    listEquipmentModels(),
    listSeriesOptions(),
  ]);
  const modelGroups = [...new Set(models.map((m) => m.group))];
  const pageHref = (p: number) => {
    const u = new URLSearchParams({ ...filter, page: String(p) });
    for (const [k, v] of [...u]) if (!v) u.delete(k);
    return `/admin?${u}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Товары</h1>
          <p className="text-sm text-zinc-500">
            {STATUSES.map((st) => `${STATUS_LABELS[st]}: ${counts[st] ?? 0}`).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
        <Link href="/admin/products/new" className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white">+ Новый товар</Link>
        {/* A file download, not a page: a plain link is intended. */}
        <a href="/admin/export" download className="rounded border border-zinc-300 bg-white px-3 py-1.5 text-sm hover:bg-zinc-100">Экспорт CSV</a>
        <Link href="/admin/import" className="rounded border border-zinc-300 bg-white px-3 py-1.5 text-sm hover:bg-zinc-100">Импорт CSV</Link>
        <form action={recalcAllPrices}>
          <button className="rounded border border-zinc-300 bg-white px-3 py-1.5 text-sm hover:bg-zinc-100" title="Цена нетто = нетто конкурента × 0.97, но не ниже себестоимости; брутто = нетто × (1 + НДС)">
            Пересчитать все цены (−3%, не ниже себестоимости)
          </button>
        </form>
        </div>
      </div>

      <form className="flex flex-wrap gap-2" action="/admin">
        <input name="q" defaultValue={filter.q} placeholder="SKU, OEM-номер или название" className="w-72 rounded border border-zinc-300 px-3 py-1.5 text-sm" />
        <select name="status" defaultValue={filter.status} className="rounded border border-zinc-300 px-2 py-1.5 text-sm">
          <option value="">Все статусы</option>
          {STATUSES.map((st) => <option key={st} value={st}>{STATUS_LABELS[st]}</option>)}
        </select>
        <select name="node" defaultValue={filter.node} className="rounded border border-zinc-300 px-2 py-1.5 text-sm">
          <option value="">Все узлы</option>
          {assemblies.map((a) => <option key={a.id} value={a.slug}>{a.label}</option>)}
        </select>
        <select name="model" defaultValue={filter.model} className="max-w-56 rounded border border-zinc-300 px-2 py-1.5 text-sm">
          <option value="">Все модели</option>
          {modelGroups.map((g) => (
            <optgroup key={g} label={g}>{models.filter((m) => m.group === g).map((m) => <option key={m.id} value={m.id}>{m.modelName}</option>)}</optgroup>
          ))}
        </select>
        <select name="issue" defaultValue={filter.issue} className="rounded border border-zinc-300 px-2 py-1.5 text-sm">
          <option value="">Любая заполненность</option>
          {Object.entries(PRODUCT_ISSUES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <button className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white">Найти</button>
        {(filter.q || filter.status || filter.node || filter.model || filter.issue) && <Link href="/admin" className="px-2 py-1.5 text-sm text-zinc-500 underline">Сбросить</Link>}
      </form>

      <form action={bulkUpdate}>
        <BulkBar
          total={total}
          series={series}
          assemblies={assemblies.map((a) => ({ id: a.id, name: a.label }))}
          attributes={attributes.map((a) => ({ id: a.id, name: a.nameRu ?? a.code, unit: a.unit }))}
          models={models.map((m) => ({ id: m.id, name: `${m.group} · ${m.modelName}` }))}
        />
        <div className="overflow-x-auto rounded border border-zinc-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-zinc-100 text-left text-xs uppercase text-zinc-500">
              <tr>
                <th className="w-8 p-2"></th>
                <th className="p-2">SKU</th>
                <th className="p-2">Название (ru)</th>
                <th className="p-2">OEM</th>
                <th className="p-2">Узел</th>
                <th className="p-2">Статус</th>
                <th className="p-2 text-right">Остаток</th>
                <th className="p-2 text-right">Конкурент нетто</th>
                <th className="p-2 text-right">Себест. нетто</th>
                <th className="p-2 text-right">Наша брутто</th>
                <th className="p-2">PL</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id} className="border-t border-zinc-100 hover:bg-zinc-50">
                  <td className="p-2"><input type="checkbox" name="ids" value={p.id} aria-label={`Выбрать ${p.sku}`} /></td>
                  <td className="p-2 font-mono"><Link href={`/admin/products/${p.id}`} className="text-blue-700 hover:underline">{p.sku}</Link></td>
                  <td className="p-2">{p.name ?? "—"}</td>
                  <td className="p-2 font-mono text-xs">{p.oem ?? "—"}</td>
                  <td className="p-2 text-xs">{assemblies.find((a) => a.slug === p.node)?.label ?? <span className="text-amber-600">нет</span>}</td>
                  <td className="p-2">{STATUS_LABELS[p.status]}</td>
                  <td className="p-2 text-right">{p.stockQty}</td>
                  <td className="p-2 text-right">{p.competitorPricePln ?? "—"}</td>
                  <td className="p-2 text-right">{p.landedCostPln ?? <span className="text-amber-600">нет</span>}</td>
                  <td className="p-2 text-right font-medium">{p.priceGrossPln}</td>
                  <td className="p-2">{p.hasPl ? "✓" : <span className="text-amber-600">нет</span>}</td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr><td colSpan={11} className="p-6 text-center text-zinc-500">Ничего не найдено</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </form>

      {pages > 1 && (
        <nav className="flex items-center gap-3 text-sm">
          {page > 1 && <Link href={pageHref(page - 1)} className="underline">← Назад</Link>}
          <span className="text-zinc-500">Страница {page} из {pages}</span>
          {page < pages && <Link href={pageHref(page + 1)} className="underline">Вперёд →</Link>}
        </nav>
      )}
    </div>
  );
}
