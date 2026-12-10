import type { Metadata } from "next";
import { localeAlternates } from "@/lib/site";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GridSkeleton } from "@/components/shop/loading";
import { Pager } from "@/components/shop/pager";
import { ProductGrid } from "@/components/shop/product-card";
import { getModel, listCategories, listProducts } from "@/lib/shop/catalog";
import { one, shopLocale } from "@/lib/shop/locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/models/[id]">): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  const id = Number((await params).id);
  const model = Number.isInteger(id) ? await getModel(id) : null;
  if (!model) return {};
  const title = `${t.model.title} ${model.make} ${model.modelName}`;
  return { title, description: `${title}. ${t.home.heroText}`, alternates: localeAlternates(locale, () => `/models/${id}`) };
}

export default function ModelPage(props: PageProps<"/[locale]/models/[id]">) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Model {...props} />
    </Suspense>
  );
}

async function Model({ params, searchParams }: PageProps<"/[locale]/models/[id]">) {
  const { locale, t } = await shopLocale();
  const id = Number((await params).id);
  const sp = await searchParams;
  const cat = one(sp.category) || undefined;
  const page = Number(one(sp.page)) || 1;
  const model = Number.isInteger(id) ? await getModel(id) : null;
  if (!model) notFound();
  const [categories, list] = await Promise.all([
    listCategories(locale),
    listProducts(locale, { modelId: id, categorySlug: cat, page }),
  ]);
  const href = (p: { category?: string; page?: number }) => {
    const q = new URLSearchParams();
    if (p.category) q.set("category", p.category);
    if (p.page && p.page > 1) q.set("page", String(p.page));
    const s = q.toString();
    return `/${locale}/models/${id}${s ? `?${s}` : ""}`;
  };
  return (
    <div className="space-y-4">
      <Link href={`/${locale}/models`} className="text-sm text-zinc-500 hover:text-brand-700">← {t.model.all}</Link>
      <h1 className="text-2xl font-semibold">{t.model.title} {model.make} {model.modelName}</h1>
      <div className="flex flex-wrap gap-2 text-sm">
        <Link href={href({})} className={`rounded-full border px-3 py-1 ${!cat ? "border-brand-600 text-brand-700" : "border-zinc-300"}`}>{t.catalog.allCategories}</Link>
        {categories.map((c) => (
          <Link key={c.id} href={href({ category: c.slug })} className={`rounded-full border px-3 py-1 ${cat === c.slug ? "border-brand-600 text-brand-700" : "border-zinc-300"}`}>{c.name}</Link>
        ))}
      </div>
      <p className="text-sm text-zinc-500">{list.total} {t.catalog.products}</p>
      {list.items.length ? <ProductGrid items={list.items} locale={locale} t={t} /> : <p className="text-zinc-500">{t.catalog.empty}</p>}
      <Pager page={list.page} pages={list.pages} href={(p) => href({ category: cat, page: p })} t={t} />
    </div>
  );
}
