// Articles (blog). Status "active" = published. Each language has its own translation and slug.
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { ShopLocale } from "@/i18n/config";
import { getCartProducts, type ProductCard } from "@/lib/shop/catalog";

export interface ArticleCard { id: number; slug: string; title: string; excerpt: string | null; coverUrl: string | null; publishedAt: Date | null }

const published = sql`a.status = 'active' and (a.published_at is null or a.published_at <= now())`;

export async function listArticles(locale: ShopLocale, limit = 50): Promise<ArticleCard[]> {
  return (await db.execute(sql`
    select a.id, t.slug, t.title, t.excerpt, a.cover_url as "coverUrl", a.published_at as "publishedAt"
    from articles a join article_translations t on t.article_id = a.id and t.locale = ${locale}
    where ${published} order by coalesce(a.published_at, a.created_at) desc limit ${limit}`)).rows as unknown as ArticleCard[];
}

export async function getArticle(locale: ShopLocale, slug: string) {
  const [a] = (await db.execute(sql`
    select a.id, t.slug, t.title, t.excerpt, t.body_md as "bodyMd", t.seo_title as "seoTitle", t.seo_description as "seoDescription",
      a.cover_url as "coverUrl", a.published_at as "publishedAt", a.created_at as "createdAt",
      (select jsonb_object_agg(x.locale, x.slug) from article_translations x where x.article_id = a.id) as slugs
    from articles a join article_translations t on t.article_id = a.id
    where ${published} and t.slug = ${slug}
    order by (t.locale = ${locale}) desc limit 1`)).rows as unknown as (ArticleCard & {
      bodyMd: string; seoTitle: string | null; seoDescription: string | null; createdAt: Date; slugs: Record<string, string> })[];
  if (!a) return null;
  const ids = (await db.execute(sql`select product_id from article_products where article_id = ${a.id} order by sort_order`)).rows.map((r) => Number(r.product_id));
  const cards = await getCartProducts(locale, ids);
  const byId = new Map(cards.map((c) => [c.id, c]));
  return { article: a, products: ids.map((id) => byId.get(id)).filter(Boolean) as ProductCard[] };
}

export async function articlesForProduct(locale: ShopLocale, productId: number): Promise<ArticleCard[]> {
  return (await db.execute(sql`
    select a.id, t.slug, t.title, t.excerpt, a.cover_url as "coverUrl", a.published_at as "publishedAt"
    from article_products ap join articles a on a.id = ap.article_id
    join article_translations t on t.article_id = a.id and t.locale = ${locale}
    where ap.product_id = ${productId} and ${published}
    order by coalesce(a.published_at, a.created_at) desc limit 6`)).rows as unknown as ArticleCard[];
}
