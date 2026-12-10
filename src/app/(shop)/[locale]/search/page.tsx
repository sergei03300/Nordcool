import type { Metadata } from "next";
import { Suspense } from "react";
import { GridSkeleton } from "@/components/shop/loading";
import { ProductGrid } from "@/components/shop/product-card";
import { searchProducts } from "@/lib/shop/catalog";
import { one, shopLocale } from "@/lib/shop/locale";

export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function SearchPage(props: PageProps<"/[locale]/search">) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Results {...props} />
    </Suspense>
  );
}

async function Results({ searchParams }: PageProps<"/[locale]/search">) {
  const { locale, t } = await shopLocale();
  const q = one((await searchParams).q).slice(0, 100);
  const { exact, other } = await searchProducts(locale, q);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{q ? <>{t.search.resultsFor} «{q}»</> : t.search.title}</h1>
      {q && exact.length === 0 && other.length === 0 && <p className="text-zinc-600">{t.search.none}</p>}
      {exact.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase text-emerald-700">{t.search.exact}</h2>
          <ProductGrid items={exact} locale={locale} t={t} />
        </section>
      )}
      {other.length > 0 && <ProductGrid items={other} locale={locale} t={t} />}
      <p className="text-xs text-zinc-400">{t.search.hint}</p>
    </div>
  );
}
