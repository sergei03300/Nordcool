import type { Metadata } from "next";
import { localeAlternates } from "@/lib/site";
import Link from "next/link";
import { Suspense } from "react";
import { GridSkeleton } from "@/components/shop/loading";
import { treeHref } from "@/components/shop/catalog-tree";
import { listMakes, listSeries } from "@/lib/shop/tree";
import { shopLocale } from "@/lib/shop/locale";
import { RecentlyViewed } from "@/components/shop/product-strips";
import { COMPANY } from "@/lib/company";
import { SITE_URL } from "@/lib/site";
import { ldJson, organization, website } from "@/lib/seo/structured";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await shopLocale();
  return { alternates: localeAlternates(locale, () => "") };
}

export default async function HomePage() {
  const { locale, t } = await shopLocale();
  return (
    <div className="space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson([organization(SITE_URL, COMPANY), website(SITE_URL, locale)]) }} />
      <section className="rounded-xl bg-gradient-to-br from-brand-700 to-brand-900 px-6 py-10 text-white md:px-10">
        <h1 className="max-w-2xl text-3xl font-bold md:text-4xl">{t.home.heroTitle}</h1>
        <p className="mt-3 max-w-2xl text-white/80">{t.home.heroText}</p>
        <form action={`/${locale}/search`} role="search" aria-label={t.tree.numberSearch} className="mt-6 flex max-w-xl" data-testid="number-search">
          <input name="q" required aria-label={t.tree.numberSearch} placeholder={t.tree.numberPlaceholder} autoComplete="off" spellCheck={false}
            className="w-full min-w-0 rounded-l-md bg-white px-4 py-3 text-zinc-900 outline-none" />
          <button className="shrink-0 rounded-r-md bg-white px-5 font-medium text-brand-700 hover:bg-brand-50">{t.search.button}</button>
        </form>
        <p className="mt-2 text-xs text-white/60">{t.tree.numberHint}</p>
      </section>
      <Suspense fallback={<GridSkeleton n={4} />}>
        <HomeSections />
      </Suspense>
      <RecentlyViewed locale={locale} t={t} />
    </div>
  );
}

// Two makes, nothing else: the catalog tree starts here (make -> unit type -> series -> model -> node).
async function HomeSections() {
  const { locale, t } = await shopLocale();
  const makes = await listMakes();
  const series = await Promise.all(makes.map((m) => listSeries(locale, m.id)));
  return (
    <section aria-labelledby="makes-title">
      <h2 id="makes-title" className="mb-4 text-xl font-semibold">{t.tree.chooseMake}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {makes.map((m, i) => {
          const types = [...new Map(series[i].map((s) => [s.typeSlug, s.typeName])).entries()];
          return (
            <div key={m.id} className="rounded-xl border border-zinc-200 p-6 hover:border-brand-600 hover:shadow-sm" data-testid="make-card">
              <Link href={treeHref(locale, m.slug)} className="block">
                <div className="text-2xl font-bold tracking-tight text-brand-900">{m.name}</div>
                <div className="mt-1 text-sm text-zinc-500">{m.count} {t.tree.parts}</div>
              </Link>
              <ul className="mt-4 space-y-2 text-sm">
                {types.map(([slug, name]) => (
                  <li key={slug}>
                    <Link href={treeHref(locale, m.slug, slug)} className="font-medium hover:text-brand-700">{name}</Link>
                    <span className="text-zinc-500">: {series[i].filter((s) => s.typeSlug === slug).map((s, j) => (
                      <span key={s.id}>{j > 0 && ", "}<Link href={treeHref(locale, m.slug, slug, s.slug)} className="hover:text-brand-700">{s.name}</Link></span>
                    ))}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
