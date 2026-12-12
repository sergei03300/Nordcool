import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { Markdown } from "@/components/markdown";
import { ProductGrid } from "@/components/shop/product-card";
import { getArticle } from "@/lib/articles";
import { shopLocale } from "@/lib/shop/locale";
import { localeAlternates, SITE_NAME } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[locale]/blog/[slug]">): Promise<Metadata> {
  const { locale } = await shopLocale();
  const data = await getArticle(locale, decodeURIComponent((await params).slug));
  if (!data) return {};
  const a = data.article;
  return {
    title: a.seoTitle || a.title,
    description: a.seoDescription || a.excerpt || undefined,
    alternates: localeAlternates(locale, (l) => (a.slugs?.[l] ? `/blog/${a.slugs[l]}` : null)),
    openGraph: { type: "article", title: a.title, images: a.coverUrl ? [a.coverUrl] : undefined },
  };
}

export default function ArticlePage(props: PageProps<"/[locale]/blog/[slug]">) {
  return <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-zinc-100" />}><Article {...props} /></Suspense>;
}

async function Article({ params }: PageProps<"/[locale]/blog/[slug]">) {
  const { locale, t } = await shopLocale();
  const slug = decodeURIComponent((await params).slug);
  const data = await getArticle(locale, slug);
  if (!data) notFound();
  const { article: a, products } = data;
  const own = a.slugs?.[locale];
  if (!own) notFound(); // no text in this language
  if (own !== slug) permanentRedirect(`/${locale}/blog/${own}`);
  const date = a.publishedAt ?? a.createdAt;
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Article", headline: a.title,
    datePublished: new Date(date).toISOString(), image: a.coverUrl ?? undefined,
    publisher: { "@type": "Organization", name: SITE_NAME }, inLanguage: locale,
  };
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div>
        <div className="text-sm text-zinc-500">{new Date(date).toLocaleDateString(locale === "pl" ? "pl-PL" : "ru-RU")}</div>
        <h1 className="mt-1 text-3xl font-bold">{a.title}</h1>
        {a.excerpt && <p className="mt-3 text-lg text-zinc-600">{a.excerpt}</p>}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {a.coverUrl && <img src={a.coverUrl} alt="" className="w-full rounded-lg" />}
      <Markdown source={a.bodyMd} />
      {products.length > 0 && (
        <section className="pt-4">
          <h2 className="mb-4 text-lg font-semibold">{t.blog.products}</h2>
          <ProductGrid items={products} locale={locale} t={t} />
        </section>
      )}
    </article>
  );
}
