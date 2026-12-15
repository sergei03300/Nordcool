import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Crumbs, NumberSearch, SeriesCards, treeHref } from "@/components/shop/catalog-tree";
import { GridSkeleton } from "@/components/shop/loading";
import { listMakes, listSeries } from "@/lib/shop/tree";
import { shopLocale } from "@/lib/shop/locale";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  return { title: t.tree.title, description: t.tree.intro, alternates: localeAlternates(locale, () => "/catalog") };
}

// The whole tree on one page: both makes, their unit types, series and models.
export default async function CatalogPage() {
  const { locale, t } = await shopLocale();
  return (
    <div className="space-y-6">
      <Crumbs crumbs={[[t.catalog.title, `/${locale}/catalog`]]} />
      <h1 className="text-2xl font-semibold">{t.tree.title}</h1>
      <p className="text-zinc-600">{t.tree.intro}</p>
      <NumberSearch locale={locale} t={t} />
      <Suspense fallback={<GridSkeleton n={6} />}><Makes /></Suspense>
    </div>
  );
}

async function Makes() {
  const { locale, t } = await shopLocale();
  const makes = await listMakes();
  const series = await Promise.all(makes.map((m) => listSeries(locale, m.id)));
  return (
    <div className="space-y-12">
      {makes.map((m, i) => (
        <section key={m.id} className="space-y-4">
          <h2 className="text-xl font-bold">
            <Link href={treeHref(locale, m.slug)} className="hover:text-brand-700">{m.name}</Link>
            <span className="ml-2 text-sm font-normal text-zinc-500">{m.count} {t.tree.parts}</span>
          </h2>
          <SeriesCards series={series[i]} locale={locale} makeSlug={m.slug} t={t} />
        </section>
      ))}
    </div>
  );
}
