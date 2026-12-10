import type { Metadata } from "next";
import { localeAlternates } from "@/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GridSkeleton } from "@/components/shop/loading";
import { Pager } from "@/components/shop/pager";
import { ProductGrid } from "@/components/shop/product-card";
import { listAssemblies, listCategories, listFacets, listModels, listProducts } from "@/lib/shop/catalog";
import { displayValue, specFiltersFromParams } from "@/lib/attributes";
import { one, shopLocale } from "@/lib/shop/locale";

export async function generateMetadata({ params, searchParams }: PageProps<"/[locale]/c/[slug]">): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  const { slug } = await params;
  const sp = await searchParams;
  const category = (await listCategories(locale)).find((c) => c.slug === slug);
  if (!category) return {};
  // Filtered and paged lists point their canonical to the plain category page.
  const filtered = Boolean(one(sp.model) || one(sp.assembly) || (Number(one(sp.page)) || 1) > 1 || Object.keys(specFiltersFromParams(sp)).length);
  return {
    title: category.name,
    description: category.description ?? `${category.name}: ${category.count} ${t.catalog.products}. ${t.home.heroText}`,
    alternates: localeAlternates(locale, () => `/c/${slug}`),
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

export default function CategoryPage(props: PageProps<"/[locale]/c/[slug]">) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Category {...props} />
    </Suspense>
  );
}

async function Category({ params, searchParams }: PageProps<"/[locale]/c/[slug]">) {
  const { locale, t } = await shopLocale();
  const { slug } = await params;
  const sp = await searchParams;
  const modelId = Number(one(sp.model)) || undefined;
  const asm = one(sp.assembly) || undefined;
  const page = Number(one(sp.page)) || 1;
  const specs = specFiltersFromParams(sp);
  const filter = { categorySlug: slug, modelId, assemblySlug: asm, specs };
  const [categories, models, assemblies, list, facets] = await Promise.all([
    listCategories(locale),
    listModels(),
    listAssemblies(locale, modelId, slug),
    listProducts(locale, { ...filter, page }),
    listFacets(locale, filter),
  ]);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();
  // Links keep the characteristic filters unless told otherwise; a new filter always starts at page 1.
  const href = (p: { model?: number; assembly?: string; page?: number; specs?: Record<string, string[]> }) => {
    const q = new URLSearchParams();
    if (p.model) q.set("model", String(p.model));
    if (p.assembly) q.set("assembly", p.assembly);
    for (const [code, vals] of Object.entries(p.specs ?? specs)) for (const v of vals) q.append(`spec_${code}`, v);
    if (p.page && p.page > 1) q.set("page", String(p.page));
    const s = q.toString();
    return `/${locale}/c/${slug}${s ? `?${s}` : ""}`;
  };
  const toggle = (code: string, value: string) => {
    const cur = specs[code] ?? [];
    const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    const { [code]: _drop, ...rest } = specs;
    void _drop;
    return href({ model: modelId, assembly: asm, specs: next.length ? { ...rest, [code]: next } : rest });
  };
  const hasSpecs = Object.keys(specs).length > 0;

  return (
    <div className="grid gap-6 md:grid-cols-[220px_1fr]">
      <aside className="order-last space-y-6 text-sm md:order-none">
        <div>
          <div className="mb-2 font-semibold">{t.catalog.title}</div>
          <ul className="space-y-1">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/${locale}/c/${c.slug}`} className={c.slug === slug ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}>
                  {c.name} <span className="text-zinc-400">({c.count})</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="mb-2 font-semibold">{t.catalog.assembly}</div>
          <ul className="space-y-1">
            <li><Link href={href({ model: modelId })} className={!asm ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}>{t.catalog.allAssemblies}</Link></li>
            {assemblies.filter((a) => a.count > 0).map((a) => (
              <li key={a.id}>
                <Link href={href({ model: modelId, assembly: a.slug })} className={asm === a.slug ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}>
                  {a.name} <span className="text-zinc-400">({a.count})</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {facets.length > 0 && (
          <div className="space-y-4" data-testid="spec-filters">
            <div>
              <div className="font-semibold">{t.product.specs}</div>
              {hasSpecs && <Link href={href({ model: modelId, assembly: asm, specs: {} })} className="text-xs text-brand-700 underline">{t.catalog.resetFilters}</Link>}
            </div>
            {facets.map((f) => (
              <div key={f.code}>
                <div className="mb-1 text-zinc-500">{f.name}</div>
                <ul className="space-y-1">
                  {f.values.map((v) => (
                    <li key={v.value}>
                      <Link
                        href={toggle(f.code, v.value)}
                        rel="nofollow"
                        aria-current={v.selected || undefined}
                        className={`flex items-center gap-2 ${v.count === 0 && !v.selected ? "pointer-events-none text-zinc-300" : v.selected ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}`}
                      >
                        <span className={`inline-block h-3.5 w-3.5 shrink-0 rounded-sm border ${v.selected ? "border-brand-600 bg-brand-600" : "border-zinc-400"}`} aria-hidden />
                        {displayValue(v.value, f.unit, locale)} <span className="text-zinc-400">({v.count})</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        <div>
          <div className="mb-2 font-semibold">{t.catalog.filterModel}</div>
          <ul className="space-y-1">
            <li><Link href={href({ assembly: asm })} className={!modelId ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}>{t.catalog.allModels}</Link></li>
            {models.map((m) => (
              <li key={m.id}>
                <Link href={href({ model: m.id, assembly: asm })} className={modelId === m.id ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}>
                  {m.make} {m.modelName}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <section>
        <h1 className="text-2xl font-semibold">{category.name}</h1>
        <p className="mb-4 text-sm text-zinc-500">{list.total} {t.catalog.products}</p>
        {list.items.length ? <ProductGrid items={list.items} locale={locale} t={t} /> : <p className="text-zinc-500">{t.catalog.empty}</p>}
        <Pager page={list.page} pages={list.pages} href={(p) => href({ model: modelId, assembly: asm, page: p })} t={t} />
      </section>
    </div>
  );
}
