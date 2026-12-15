import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Crumbs, isFilteredList, NodeTiles, NumberSearch, PartsList, treeHref, withQuery } from "@/components/shop/catalog-tree";
import { GridSkeleton } from "@/components/shop/loading";
import { specFiltersFromParams } from "@/lib/attributes";
import { findNode, getSeries, listNodes, listSeries } from "@/lib/shop/tree";
import { one, shopLocale } from "@/lib/shop/locale";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata({ params, searchParams }: PageProps<"/[locale]/[make]/[type]/[series]">): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  const p = await params;
  const series = await getSeries(locale, p.make, p.series);
  if (!series || series.type.slug !== p.type) return {};
  const title = `${t.tree.partsFor} ${series.make.name} ${series.name}`;
  return {
    title, description: `${title} (${series.type.name}). ${t.home.heroText}`,
    alternates: localeAlternates(locale, () => `/${series.make.slug}/${series.type.slug}/${series.slug}`),
    ...(isFilteredList(await searchParams) ? { robots: { index: false, follow: true } } : {}),
  };
}

export default function SeriesPage(props: PageProps<"/[locale]/[make]/[type]/[series]">) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <SeriesView {...props} />
    </Suspense>
  );
}

async function SeriesView({ params, searchParams }: PageProps<"/[locale]/[make]/[type]/[series]">) {
  const { locale, t } = await shopLocale();
  const p = await params;
  const sp = await searchParams;
  const series = await getSeries(locale, p.make, p.series);
  // The unit type is part of the address; a wrong one is a page that does not exist.
  if (!series || series.type.slug !== p.type) notFound();
  const base = treeHref(locale, series.make.slug, series.type.slug, series.slug);
  const scope = { seriesId: series.id };
  const [all, nodes] = await Promise.all([listSeries(locale, series.make.id, series.type.id), listNodes(locale, scope)]);
  const models = all.find((s) => s.id === series.id)?.models ?? [];
  const node = findNode(nodes, one(sp.node))?.node;
  const specs = specFiltersFromParams(sp);
  const page = Number(one(sp.page)) || 1;
  return (
    <div className="space-y-6">
      <Crumbs crumbs={[
        [t.catalog.title, `/${locale}/catalog`], [series.make.name, treeHref(locale, series.make.slug)],
        [series.type.name, treeHref(locale, series.make.slug, series.type.slug)], [series.name, base],
      ]} />
      <h1 className="text-2xl font-semibold">{t.tree.partsFor} {series.make.name} {series.name}{node && <span className="text-zinc-500"> · {node.name}</span>}</h1>
      <NumberSearch locale={locale} t={t} />
      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-500">{t.tree.chooseModel}</h2>
        <div className="flex flex-wrap gap-2">
          {models.map((m) => (
            <Link key={m.id} href={treeHref(locale, series.make.slug, series.type.slug, series.slug, m.slug)} data-testid="model-link"
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:border-brand-600 hover:text-brand-700">
              <span className="font-medium">{m.name}</span> <span className="text-xs text-zinc-500">{m.count}</span>
            </Link>
          ))}
        </div>
      </section>
      <NodeTiles nodes={nodes} current={node?.slug} allHref={base} href={(slug) => withQuery(base, { node: slug })} t={t} />
      <Suspense fallback={<GridSkeleton />}>
        <PartsList locale={locale} t={t} filter={{ scope, assemblySlug: node?.slug }} page={page} specs={specs}
          href={(q) => withQuery(base, { node: node?.slug, ...q })} />
      </Suspense>
    </div>
  );
}
