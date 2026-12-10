import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GridSkeleton } from "@/components/shop/loading";
import { Pager } from "@/components/shop/pager";
import { ProductGrid } from "@/components/shop/product-card";
import { listCategories, listModels, listProducts } from "@/lib/shop/catalog";
import { one, shopLocale } from "@/lib/shop/locale";

export default function CategoryPage(props: PageProps<"/[locale]/c/[slug]">) {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Category {...props} />
    </Suspense>
  );
}

async function Category({ params, searchParams }: PageProps<"/[locale]/c/[slug]">) {
  const { locale, t } = await shopLocale();
  const { slug } = await params;
  const sp = await searchParams;
  const modelId = Number(one(sp.model)) || undefined;
  const page = Number(one(sp.page)) || 1;
  const [categories, models, list] = await Promise.all([
    listCategories(locale),
    listModels(),
    listProducts(locale, { categorySlug: slug, modelId, page }),
  ]);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();
  const href = (p: { model?: number; page?: number }) => {
    const q = new URLSearchParams();
    if (p.model) q.set("model", String(p.model));
    if (p.page && p.page > 1) q.set("page", String(p.page));
    const s = q.toString();
    return `/${locale}/c/${slug}${s ? `?${s}` : ""}`;
  };

  return (
    <div className="grid gap-6 md:grid-cols-[220px_1fr]">
      <aside className="order-last space-y-6 text-sm md:order-none">
        <div>
          <div className="mb-2 font-semibold">{t.catalog.title}</div>
          <ul className="space-y-1">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/${locale}/c/${c.slug}`} className={c.slug === slug ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}>
                  {c.name} <span className="text-zinc-400">({c.count})</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="mb-2 font-semibold">{t.catalog.filterModel}</div>
          <ul className="space-y-1">
            <li><Link href={href({})} className={!modelId ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}>{t.catalog.allModels}</Link></li>
            {models.map((m) => (
              <li key={m.id}>
                <Link href={href({ model: m.id })} className={modelId === m.id ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}>
                  {m.make} {m.modelName}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <section>
        <h1 className="text-2xl font-semibold">{category.name}</h1>
        <p className="mb-4 text-sm text-zinc-500">{list.total} {t.catalog.products}</p>
        {list.items.length ? <ProductGrid items={list.items} locale={locale} t={t} /> : <p className="text-zinc-500">{t.catalog.empty}</p>}
        <Pager page={list.page} pages={list.pages} href={(p) => href({ model: modelId, page: p })} t={t} />
      </section>
    </div>
  );
}
