import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Crumbs, NumberSearch, SeriesCards, treeHref } from "@/components/shop/catalog-tree";
import { GridSkeleton } from "@/components/shop/loading";
import { getMake, listSeries } from "@/lib/shop/tree";
import { shopLocale } from "@/lib/shop/locale";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[locale]/[make]">): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  const { make: slug } = await params;
  const make = await getMake(slug);
  if (!make) return {};
  return {
    title: `${t.tree.partsFor} ${make.name}`,
    description: t.tree.makeIntro.replace("{make}", make.name),
    alternates: localeAlternates(locale, () => `/${make.slug}`),
  };
}

export default function MakePage(props: PageProps<"/[locale]/[make]">) {
  return (
    <Suspense fallback={<GridSkeleton n={6} />}>
      <Make {...props} />
    </Suspense>
  );
}

async function Make({ params }: PageProps<"/[locale]/[make]">) {
  const { locale, t } = await shopLocale();
  const make = await getMake((await params).make);
  if (!make) notFound();
  const series = await listSeries(locale, make.id);
  const types = [...new Map(series.map((s) => [s.typeSlug, s.typeName])).entries()];
  return (
    <div className="space-y-6">
      <Crumbs crumbs={[[t.catalog.title, `/${locale}/catalog`], [make.name, treeHref(locale, make.slug)]]} />
      <h1 className="text-2xl font-semibold">{t.tree.partsFor} {make.name}</h1>
      <p className="text-zinc-600">{t.tree.makeIntro.replace("{make}", make.name)}</p>
      <NumberSearch locale={locale} t={t} />
      <nav aria-label={t.tree.types} className="flex flex-wrap gap-2">
        {types.map(([slug, name]) => (
          <Link key={slug} href={treeHref(locale, make.slug, slug)} className="rounded-full border border-zinc-300 px-3 py-1.5 text-sm hover:border-brand-600 hover:text-brand-700">{name}</Link>
        ))}
      </nav>
      <SeriesCards series={series} locale={locale} makeSlug={make.slug} t={t} />
    </div>
  );
}
