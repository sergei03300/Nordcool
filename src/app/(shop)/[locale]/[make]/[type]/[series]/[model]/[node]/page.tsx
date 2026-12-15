import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Crumbs, isFilteredList, NodeTiles, NumberSearch, PartsList, treeHref, withQuery } from "@/components/shop/catalog-tree";
import { GridSkeleton } from "@/components/shop/loading";
import { specFiltersFromParams } from "@/lib/attributes";
import { findNode, getModelInSeries, getSeries, listNodes } from "@/lib/shop/tree";
import { one, shopLocale } from "@/lib/shop/locale";
import { localeAlternates } from "@/lib/site";

type Props = PageProps<"/[locale]/[make]/[type]/[series]/[model]/[node]">;

async function load(p: Awaited<Props["params"]>) {
  const { locale } = await shopLocale();
  const series = await getSeries(locale, p.make, p.series);
  if (!series || series.type.slug !== p.type) return null;
  const model = await getModelInSeries(series, p.model);
  if (!model) return null;
  const nodes = await listNodes(locale, { modelId: model.id });
  const found = findNode(nodes, p.node);
  return found ? { model, nodes, ...found } : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  const d = await load(await params);
  if (!d) return {};
  const s = d.model.series;
  const title = `${d.node.name} ${s.make.name} ${d.model.name}`;
  return {
    title, description: `${title}: ${d.node.count} ${t.tree.parts}. ${t.home.heroText}`,
    alternates: localeAlternates(locale, () => `/${s.make.slug}/${s.type.slug}/${s.slug}/${d.model.slug}/${d.node.slug}`),
    // Pages without parts are not worth indexing.
    ...(isFilteredList(await searchParams) || d.node.count === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default function NodePage(props: Props) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <NodeView {...props} />
    </Suspense>
  );
}

async function NodeView({ params, searchParams }: Props) {
  const { locale, t } = await shopLocale();
  const d = await load(await params);
  if (!d) notFound();
  const sp = await searchParams;
  const { model, node, parent, nodes } = d;
  const s = model.series;
  const modelHref = treeHref(locale, s.make.slug, s.type.slug, s.slug, model.slug);
  const base = `${modelHref}/${node.slug}`;
  return (
    <div className="space-y-6">
      <Crumbs crumbs={[
        [t.catalog.title, `/${locale}/catalog`], [s.make.name, treeHref(locale, s.make.slug)],
        [s.type.name, treeHref(locale, s.make.slug, s.type.slug)], [s.name, treeHref(locale, s.make.slug, s.type.slug, s.slug)],
        [model.name, modelHref], ...(parent ? [[parent.name, `${modelHref}/${parent.slug}`] as [string, string]] : []), [node.name, base],
      ]} />
      <h1 className="text-2xl font-semibold">{node.name} <span className="text-zinc-500">· {s.make.name} {model.name}</span></h1>
      <NumberSearch locale={locale} t={t} />
      <NodeTiles nodes={nodes} current={node.slug} allHref={modelHref} href={(slug) => `${modelHref}/${slug}`} t={t} />
      <Suspense fallback={<GridSkeleton />}>
        <PartsList locale={locale} t={t} filter={{ scope: { modelId: model.id }, assemblySlug: node.slug }} page={Number(one(sp.page)) || 1}
          specs={specFiltersFromParams(sp)} href={(q) => withQuery(base, q)} />
      </Suspense>
    </div>
  );
}
