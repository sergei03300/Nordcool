import type { Metadata } from "next";
import { localeAlternates } from "@/lib/site";
import Link from "next/link";
import { Suspense } from "react";
import { listCategories } from "@/lib/shop/catalog";
import { shopLocale } from "@/lib/shop/locale";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  return { title: t.catalog.title, alternates: localeAlternates(locale, () => "/c") };
}

export default async function CatalogPage() {
  const { t } = await shopLocale();
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">{t.catalog.title}</h1>
      <Suspense fallback={null}><Categories /></Suspense>
    </div>
  );
}

async function Categories() {
  const { locale, t } = await shopLocale();
  const categories = await listCategories(locale);
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {categories.map((c) => (
        <Link key={c.id} href={`/${locale}/c/${c.slug}`} className="rounded-lg border border-zinc-200 p-5 hover:border-brand-600">
          <div className="text-lg font-medium">{c.name}</div>
          <div className="mt-1 text-sm text-zinc-500">{c.count} {t.catalog.products}</div>
        </Link>
      ))}
    </div>
  );
}
