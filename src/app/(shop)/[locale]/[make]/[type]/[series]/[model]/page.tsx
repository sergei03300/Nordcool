import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Crumbs, isFilteredList, NodeTiles, NumberSearch, PartsList, treeHref, withQuery } from "@/components/shop/catalog-tree";
import { GridSkeleton } from "@/components/shop/loading";
import { specFiltersFromParams } from "@/lib/attributes";
import { getModelInSeries, getSeries, listNodes, listSeries } from "@/lib/shop/tree";
import { one, shopLocale } from "@/lib/shop/locale";
import { localeAlternates } from "@/lib/site";

type Props = PageProps<"/[locale]/[make]/[type]/[series]/[model]">;

async function load(p: Awaited<Props["params"]>) {
  const { locale } = await shopLocale();
  const series = await getSeries(locale, p.make, p.series);
  if (!series || series.type.slug !== p.type) return null;
  return getModelInSeries(series, p.model);
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  const model = await load(await params);
  if (!model) return {};
  const s = model.series;
  const title = `${t.tree.partsFor} ${s.make.name} ${model.name}`;
  return {
    title, description: `${title} (${s.name}, ${s.type.name}). ${t.home.heroText}`,
    alternates: localeAlternates(locale, () => `/${s.make.slug}/${s.type.slug}/${s.slug}/${model.slug}`),
    ...(isFilteredList(await searchParams) ? { robots: { index: false, follow: true } } : {}),
  };
}

export default function ModelPage(props: Props) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <ModelView {...props} />
    </Suspense>
  );
}

async function ModelView({ params, searchParams }: Props) {
  const { locale, t } = await shopLocale();
  const model = await load(await params);
  if (!model) notFound();
  const sp = await searchParams;
  const s = model.series;
  const base = treeHref(locale, s.make.slug, s.type.slug, s.slug, model.slug);
  const scope = { modelId: model.id };
  const [nodes, all] = await Promise.all([listNodes(locale, scope), listSeries(locale, s.make.id, s.type.id)]);
  const siblings = (all.find((x) => x.id === s.id)?.models ?? []).filter((m) => m.id !== model.id);
  return (
    <div className="space-y-6">
      <Crumbs crumbs={[
        [t.catalog.title, `/${locale}/catalog`], [s.make.name, treeHref(locale, s.make.slug)],
        [s.type.name, treeHref(locale, s.make.slug, s.type.slug)], [s.name, treeHref(locale, s.make.slug, s.type.slug, s.slug)], [model.name, base],
      ]} />
      <h1 className="text-2xl font-semibold">{t.tree.partsFor} {s.make.name} {model.name}</h1>
      <NumberSearch locale={locale} t={t} />
      <NodeTiles nodes={nodes} allHref={base} href={(slug) => `${base}/${slug}`} t={t} />
      <Suspense fallback={<GridSkeleton />}>
        <PartsList locale={locale} t={t} filter={{ scope }} page={Number(one(sp.page)) || 1} specs={specFiltersFromParams(sp)}
          href={(q) => withQuery(base, q)} />
      </Suspense>
      {siblings.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-zinc-500">{t.tree.otherModels} {s.name}</h2>
          <div className="flex flex-wrap gap-2">
            {siblings.map((m) => (
              <Link key={m.id} href={treeHref(locale, s.make.slug, s.type.slug, s.slug, m.slug)} className="rounded-full border border-zinc-300 px-3 py-1 text-sm hover:border-brand-600 hover:text-brand-700">{m.name}</Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
