import type { Metadata } from "next";
import { localeAlternates } from "@/lib/site";
import Link from "next/link";
import { Suspense } from "react";
import { listModels } from "@/lib/shop/catalog";
import { shopLocale } from "@/lib/shop/locale";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  return { title: t.home.byModel, alternates: localeAlternates(locale, () => "/models") };
}

export default async function ModelsPage() {
  const { t } = await shopLocale();
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">{t.home.byModel}</h1>
      <Suspense fallback={null}><Models /></Suspense>
    </div>
  );
}

async function Models() {
  const { locale, t } = await shopLocale();
  const models = await listModels();
  const makes = [...new Set(models.map((m) => m.make))];
  return (
    <div className="grid gap-8 md:grid-cols-2">
      {makes.map((make) => (
        <section key={make}>
          <h2 className="mb-3 font-semibold">{make}</h2>
          <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200">
            {models.filter((m) => m.make === make).map((m) => (
              <li key={m.id}>
                <Link href={`/${locale}/models/${m.id}`} className="flex justify-between px-4 py-3 hover:bg-zinc-50">
                  <span>{m.modelName}</span>
                  <span className="text-sm text-zinc-400">{m.count} {t.catalog.products}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
