import type { Metadata } from "next";
import { localeAlternates } from "@/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GridSkeleton } from "@/components/shop/loading";
import { Pager } from "@/components/shop/pager";
import { ProductGrid } from "@/components/shop/product-card";
import { getModel, listAssemblies, listFacets, listProducts } from "@/lib/shop/catalog";
import { appendSpecParams, specFiltersFromParams } from "@/lib/attributes";
import { SpecFilters } from "@/components/shop/spec-filters";
import { one, shopLocale } from "@/lib/shop/locale";
import { breadcrumbList, ldJson } from "@/lib/seo/structured";
import { SITE_URL } from "@/lib/site";


export async function generateMetadata({ params, searchParams }: PageProps<"/[locale]/models/[id]">): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  const id = Number((await params).id);
  const model = Number.isInteger(id) ? await getModel(id) : null;
  if (!model) return {};
  const title = `${t.model.title} ${model.make} ${model.modelName}`;
  const sp = await searchParams;
  const filtered = (Number(one(sp.page)) || 1) > 1 || Object.keys(specFiltersFromParams(sp)).length > 0;
  return {
    title, description: `${title}. ${t.home.heroText}`, alternates: localeAlternates(locale, () => `/models/${id}`),
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

export default function ModelPage(props: PageProps<"/[locale]/models/[id]">) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Model {...props} />
    </Suspense>
  );
}

async function Model({ params, searchParams }: PageProps<"/[locale]/models/[id]">) {
  const { locale, t } = await shopLocale();
  const id = Number((await params).id);
  const sp = await searchParams;
  const asm = one(sp.assembly) || undefined;
  const page = Number(one(sp.page)) || 1;
  const model = Number.isInteger(id) ? await getModel(id) : null;
  if (!model) notFound();
  const specs = specFiltersFromParams(sp);
  const [assemblies, list, facets] = await Promise.all([
    listAssemblies(locale, id),
    listProducts(locale, { modelId: id, assemblySlug: asm, specs, page }),
    listFacets(locale, { modelId: id, assemblySlug: asm, specs }),
  ]);
  // Switching the assembly drops characteristic filters: they differ between assemblies.
  const href = (p: { assembly?: string; page?: number; specs?: Record<string, string[]> }) => {
    const q = new URLSearchParams();
    if (p.assembly) q.set("assembly", p.assembly);
    appendSpecParams(q, p.specs ?? {});
    if (p.page && p.page > 1) q.set("page", String(p.page));
    const s = q.toString();
    return `/${locale}/models/${id}${s ? `?${s}` : ""}`;
  };
  const current = assemblies.find((a) => a.slug === asm);
  return (
    <div className="space-y-5">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbList(SITE_URL, [[t.nav.models, `/${locale}/models`], [`${model.make} ${model.modelName}`, `/${locale}/models/${id}`]])) }} />
      <Link href={`/${locale}/models`} className="text-sm text-zinc-500 hover:text-brand-700">← {t.model.all}</Link>
      <h1 className="text-2xl font-semibold">{t.model.title} {model.make} {model.modelName}{current && <span className="text-zinc-500"> · {current.name}</span>}</h1>
      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-500">{t.model.byAssembly}</h2>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          <Link href={href({})} className={`rounded-lg border p-3 text-sm ${!asm ? "border-brand-600 bg-brand-50 text-brand-700" : "border-zinc-200 hover:border-brand-600"}`}>
            <div className="font-medium">{t.catalog.allAssemblies}</div>
          </Link>
          {assemblies.filter((a) => a.count > 0).map((a) => (
            <Link key={a.id} href={href({ assembly: a.slug })} className={`rounded-lg border p-3 text-sm ${asm === a.slug ? "border-brand-600 bg-brand-50 text-brand-700" : "border-zinc-200 hover:border-brand-600"}`}>
              <div className="font-medium">{a.name}</div>
              <div className="text-xs text-zinc-500">{a.count} {t.catalog.products}</div>
            </Link>
          ))}
        </div>
      </section>
      <div className={facets.length ? "grid gap-6 md:grid-cols-[220px_1fr]" : ""}>
        {facets.length > 0 && (
          <aside className="order-last text-sm md:order-none">
            <SpecFilters facets={facets} specs={specs} locale={locale} t={t} href={(next) => href({ assembly: asm, specs: next })} />
          </aside>
        )}
        <div className="space-y-5">
          <p className="text-sm text-zinc-500">{list.total} {t.catalog.products}</p>
          {list.items.length ? <ProductGrid items={list.items} locale={locale} t={t} /> : <p className="text-zinc-500">{t.catalog.empty}</p>}
          <Pager page={list.page} pages={list.pages} href={(p) => href({ assembly: asm, page: p, specs })} t={t} />
        </div>
      </div>
    </div>
  );
}
