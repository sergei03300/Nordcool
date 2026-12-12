import type { Metadata } from "next";
import { localeAlternates } from "@/lib/site";
import Link from "next/link";
import { Suspense } from "react";
import { GridSkeleton } from "@/components/shop/loading";
import { listCategories, listModels } from "@/lib/shop/catalog";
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
        <form action={`/${locale}/search`} className="mt-6 flex max-w-xl">
          <input name="q" placeholder={t.search.placeholder} className="w-full rounded-l-md bg-white px-4 py-3 text-zinc-900 outline-none" />
          <button className="rounded-r-md bg-white px-5 font-medium text-brand-700 hover:bg-brand-50">{t.search.button}</button>
        </form>
        <p className="mt-2 text-xs text-white/60">{t.search.hint}</p>
      </section>
      <Suspense fallback={<GridSkeleton n={4} />}>
        <HomeSections />
      </Suspense>
      <RecentlyViewed locale={locale} t={t} />
    </div>
  );
}

async function HomeSections() {
  const { locale, t } = await shopLocale();
  const [categories, models] = await Promise.all([listCategories(locale), listModels()]);
  const makes = [...new Set(models.map((m) => m.make))];
  return (
    <>
      <section>
        <h2 className="mb-4 text-xl font-semibold">{t.home.categories}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {categories.map((c) => (
            <Link key={c.id} href={`/${locale}/c/${c.slug}`} className="rounded-lg border border-zinc-200 p-5 hover:border-brand-600 hover:shadow-sm">
              <div className="text-lg font-medium">{c.name}</div>
              <div className="mt-1 text-sm text-zinc-500">{c.count} {t.catalog.products}</div>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-xl font-semibold">{t.home.byModel}</h2>
        <div className="grid gap-6 md:grid-cols-2">
          {makes.map((make) => (
            <div key={make}>
              <div className="mb-2 text-sm font-semibold text-zinc-500">{make}</div>
              <div className="flex flex-wrap gap-2">
                {models.filter((m) => m.make === make).map((m) => (
                  <Link key={m.id} href={`/${locale}/models/${m.id}`} className="rounded-full border border-zinc-300 px-3 py-1.5 text-sm hover:border-brand-600 hover:text-brand-700">
                    {m.modelName} <span className="text-zinc-500">· {m.count}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
