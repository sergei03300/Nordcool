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

  const [tree, products, articles] = await Promise.all([
    // Catalog tree pages: makes, make/type, series, models and model/node pages that have parts.
    db.execute(sql`
      with s as (
        select s.id, mk.slug as make, ut.slug as type, s.slug as series, mk.sort_order as o1, ut.sort_order as o2, s.sort_order as o3
        from unit_series s join unit_makes mk on mk.id = s.make_id join unit_types ut on ut.id = s.type_id
        where s.is_active and mk.is_active),
      m as (select m.id, s.make || '/' || s.type || '/' || s.series || '/' || m.slug as path from equipment_models m join s on s.id = m.series_id where m.slug is not null),
      nodes as (
        select distinct m.path || '/' || a.slug as path from m
        join product_compatibility pc on pc.equipment_model_id = m.id
        join products p on p.id = pc.product_id and p.status = 'active'
        join assemblies a on a.id = p.assembly_id or a.id = (select parent_id from assemblies where id = p.assembly_id))
      select path, 0.8 as priority from (select distinct make as path from s) x
      union all select path, 0.8 from (select distinct make || '/' || type as path from s) x
      union all select make || '/' || type || '/' || series, 0.7 from s
      union all select path, 0.7 from m
      union all select path, 0.6 from nodes`),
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
    ...entry(each("/catalog"), undefined, 0.9),
    ...tree.rows.flatMap((r) => entry(each(`/${r.path}`), undefined, Number(r.priority))),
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
