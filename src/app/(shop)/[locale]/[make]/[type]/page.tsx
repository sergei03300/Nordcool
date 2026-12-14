import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Crumbs, NumberSearch, SeriesCards, treeHref } from "@/components/shop/catalog-tree";
import { GridSkeleton } from "@/components/shop/loading";
import { getMake, getType, listSeries } from "@/lib/shop/tree";
import { shopLocale } from "@/lib/shop/locale";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[locale]/[make]/[type]">): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  const p = await params;
  const [make, type] = await Promise.all([getMake(p.make), getType(locale, p.type)]);
  if (!make || !type) return {};
  const title = `${t.tree.partsFor} ${make.name}: ${type.name}`;
  return { title, description: `${title}. ${t.home.heroText}`, alternates: localeAlternates(locale, () => `/${make.slug}/${type.slug}`) };
}

export default function TypePage(props: PageProps<"/[locale]/[make]/[type]">) {
  return (
    <Suspense fallback={<GridSkeleton n={6} />}>
      <Type {...props} />
    </Suspense>
  );
}

async function Type({ params }: PageProps<"/[locale]/[make]/[type]">) {
  const { locale, t } = await shopLocale();
  const p = await params;
  const [make, type] = await Promise.all([getMake(p.make), getType(locale, p.type)]);
  if (!make || !type) notFound();
  const all = await listSeries(locale, make.id);
  const series = all.filter((s) => s.typeId === type.id);
  if (!series.length) notFound();
  const types = [...new Map(all.map((s) => [s.typeSlug, s.typeName])).entries()];
  return (
    <div className="space-y-6">
      <Crumbs crumbs={[[t.catalog.title, `/${locale}/catalog`], [make.name, treeHref(locale, make.slug)], [type.name, treeHref(locale, make.slug, type.slug)]]} />
      <h1 className="text-2xl font-semibold">{t.tree.partsFor} {make.name}: {type.name}</h1>
      <NumberSearch locale={locale} t={t} />
      <nav aria-label={t.tree.types} className="flex flex-wrap gap-2">
        {types.map(([slug, name]) => (
          <Link key={slug} href={treeHref(locale, make.slug, slug)} aria-current={slug === type.slug ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm ${slug === type.slug ? "border-brand-600 bg-brand-50 text-brand-700" : "border-zinc-300 hover:border-brand-600 hover:text-brand-700"}`}>{name}</Link>
        ))}
      </nav>
      <h2 className="text-lg font-semibold">{t.tree.series}</h2>
      <SeriesCards series={series} locale={locale} makeSlug={make.slug} t={t} grouped={false} />
    </div>
  );
}
