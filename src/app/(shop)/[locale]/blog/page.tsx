import type { Metadata } from "next";
import { Suspense } from "react";
import { ArticleList } from "@/components/shop/article-list";
import { listArticles } from "@/lib/articles";
import { shopLocale } from "@/lib/shop/locale";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  return { title: t.blog.title, alternates: localeAlternates(locale, () => "/blog") };
}

export default async function BlogPage() {
  const { t } = await shopLocale();
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">{t.blog.title}</h1>
      <Suspense fallback={null}><Articles /></Suspense>
    </div>
  );
}

async function Articles() {
  const { locale, t } = await shopLocale();
  const items = await listArticles(locale);
  return items.length ? <ArticleList items={items} locale={locale} readMore={t.blog.readMore} /> : <p className="text-zinc-500">{t.blog.empty}</p>;
}
