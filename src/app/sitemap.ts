import type { MetadataRoute } from "next";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { SHOP_LOCALES } from "@/i18n/config";
import { LEGAL_PAGES } from "@/lib/legal";
import { INFO_PAGES } from "@/content/info";
import { SITE_URL } from "@/lib/site";

// Every shop URL in every language, with hreflang alternates. Read from the DB on each request.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entry = (paths: Record<string, string>, lastModified?: Date, priority?: number): MetadataRoute.Sitemap =>
    Object.values(paths).map((p) => ({
      url: `${SITE_URL}${p}`,
      lastModified,
      priority,
      alternates: { languages: Object.fromEntries(Object.entries(paths).map(([l, u]) => [l, `${SITE_URL}${u}`])) },
    }));
  const each = (path: string) => Object.fromEntries(SHOP_LOCALES.map((l) => [l, `/${l}${path}`]));

  const [categories, models, products, articles] = await Promise.all([
    db.execute(sql`select slug from categories where is_active`),
    db.execute(sql`select id from equipment_models`),
    db.execute(sql`
      select p.updated_at as "updatedAt", jsonb_object_agg(t.locale, t.slug) as slugs
      from products p join product_translations t on t.product_id = p.id
      where p.status = 'active' group by p.id order by p.id`),
    db.execute(sql`
      select coalesce(a.published_at, a.created_at) as "date", jsonb_object_agg(t.locale, t.slug) as slugs
      from articles a join article_translations t on t.article_id = a.id
      where a.status = 'active' and (a.published_at is null or a.published_at <= now()) group by a.id`),
  ]);

  return [
    ...entry(each(""), undefined, 1),
    ...entry(each("/c"), undefined, 0.8),
    ...categories.rows.flatMap((c) => entry(each(`/c/${c.slug}`), undefined, 0.8)),
    ...entry(each("/models"), undefined, 0.7),
    ...models.rows.flatMap((m) => entry(each(`/models/${m.id}`), undefined, 0.7)),
    ...products.rows.flatMap((p) => {
      const slugs = p.slugs as Record<string, string>;
      // A locale without its own translation shows the Russian text under the Russian slug.
      const paths = Object.fromEntries(SHOP_LOCALES.map((l) => [l, `/${l}/p/${encodeURIComponent(slugs[l] ?? slugs.ru ?? Object.values(slugs)[0])}`]));
      return entry(paths, p.updatedAt as Date, 0.6);
    }),
    ...entry(each("/blog"), undefined, 0.6),
    ...articles.rows.flatMap((a) => {
      // Articles exist only in the languages they were written in.
      const slugs = a.slugs as Record<string, string>;
      return entry(Object.fromEntries(Object.entries(slugs).map(([l, s]) => [l, `/${l}/blog/${s}`])), a.date as Date, 0.5);
    }),
    ...INFO_PAGES.flatMap((page) => entry(each(`/info/${page}`), undefined, 0.4)),
    ...entry(each("/contact"), undefined, 0.4),
    ...LEGAL_PAGES.flatMap((page) => entry(each(`/legal/${page}`), undefined, 0.2)),
  ];
}
