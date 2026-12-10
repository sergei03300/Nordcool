// Storefront data access. Only products with status "active" are visible in the shop.
// Texts fall back to Russian when a product has no translation for the requested locale.
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import type { ShopLocale } from "@/i18n/config";
import { normalizeNumber } from "@/lib/admin/products";

export const SHOP_PAGE_SIZE = 24;

export interface ProductCard {
  id: number;
  sku: string;
  name: string;
  slug: string;
  priceGrossPln: string;
  vatRate: string;
  stockQty: number;
  image: string | null;
  oem: string | null;
}

/** Columns of a product card. Expects alias p for products. */
const cardColumns = () => sql`
  p.id, p.sku,
  coalesce(tl.name, tr.name, p.sku) as name,
  coalesce(tl.slug, tr.slug) as slug,
  p.price_gross_pln as "priceGrossPln",
  p.vat_rate as "vatRate",
  p.stock_qty as "stockQty",
  p.image_urls->>0 as image,
  (select string_agg(a.number, ', ' order by a.id) from product_aliases a where a.product_id = p.id and a.kind = 'oem') as oem
`;
const cardJoins = (locale: ShopLocale) => sql`
  left join product_translations tl on tl.product_id = p.id and tl.locale = ${locale}
  left join product_translations tr on tr.product_id = p.id and tr.locale = 'ru'
`;

async function rows<T>(query: SQL): Promise<T[]> {
  return (await db.execute(query)).rows as T[];
}

export async function listCategories(locale: ShopLocale) {
  return rows<{ id: number; slug: string; name: string; description: string | null; count: number }>(sql`
    select c.id, c.slug, coalesce(tl.name, tr.name, c.slug) as name, coalesce(tl.description, tr.description) as description,
      (select count(*)::int from products p where p.category_id = c.id and p.status = 'active') as count
    from categories c
    left join category_translations tl on tl.category_id = c.id and tl.locale = ${locale}
    left join category_translations tr on tr.category_id = c.id and tr.locale = 'ru'
    where c.is_active
    order by c.sort_order, c.id`);
}

export async function listModels() {
  return rows<{ id: number; make: string; modelName: string; count: number }>(sql`
    select m.id, m.make, m.model_name as "modelName",
      (select count(*)::int from product_compatibility pc join products p on p.id = pc.product_id
        where pc.equipment_model_id = m.id and p.status = 'active') as count
    from equipment_models m
    order by m.make, m.model_name`);
}

export async function getModel(id: number) {
  const [m] = await rows<{ id: number; make: string; modelName: string }>(sql`
    select id, make, model_name as "modelName" from equipment_models where id = ${id}`);
  return m ?? null;
}

/** Assembly groups with the number of active products (optionally only those fitting one model). */
export async function listAssemblies(locale: ShopLocale, modelId?: number, categorySlug?: string) {
  const fits = modelId ? sql`and exists (select 1 from product_compatibility pc where pc.product_id = p.id and pc.equipment_model_id = ${modelId})` : sql``;
  const inCat = categorySlug ? sql`and p.category_id = (select id from categories where slug = ${categorySlug})` : sql``;
  return rows<{ id: number; slug: string; name: string; count: number }>(sql`
    select a.id, a.slug, coalesce(tl.name, tr.name, a.slug) as name,
      (select count(*)::int from products p where p.assembly_id = a.id and p.status = 'active' ${fits} ${inCat}) as count
    from assemblies a
    left join assembly_translations tl on tl.assembly_id = a.id and tl.locale = ${locale}
    left join assembly_translations tr on tr.assembly_id = a.id and tr.locale = 'ru'
    order by a.sort_order, a.id`);
}

export interface ListFilter {
  assemblySlug?: string;
  categorySlug?: string;
  modelId?: number;
  page?: number;
}

export async function listProducts(locale: ShopLocale, f: ListFilter) {
  const conds: SQL[] = [sql`p.status = 'active'`];
  if (f.categorySlug) conds.push(sql`p.category_id = (select id from categories where slug = ${f.categorySlug})`);
  if (f.assemblySlug) conds.push(sql`p.assembly_id = (select id from assemblies where slug = ${f.assemblySlug})`);
  if (f.modelId) conds.push(sql`exists (select 1 from product_compatibility pc where pc.product_id = p.id and pc.equipment_model_id = ${f.modelId})`);
  const where = sql.join(conds, sql` and `);
  const page = Math.max(1, f.page ?? 1);
  const [items, [{ total }]] = await Promise.all([
    rows<ProductCard>(sql`select ${cardColumns()} from products p ${cardJoins(locale)}
      where ${where} order by p.stock_qty > 0 desc, p.sku limit ${SHOP_PAGE_SIZE} offset ${(page - 1) * SHOP_PAGE_SIZE}`),
    rows<{ total: number }>(sql`select count(*)::int as total from products p where ${where}`),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / SHOP_PAGE_SIZE)) };
}

/** Search by number (OEM, interchange, competitor, SKU) ignoring spaces and dashes, then by name. */
export async function searchProducts(locale: ShopLocale, q: string) {
  const query = q.trim();
  if (!query) return { exact: [] as ProductCard[], other: [] as ProductCard[] };
  const norm = normalizeNumber(query);
  const normExpr = (col: SQL) => sql`regexp_replace(upper(${col}), '[\\s\\-./]', '', 'g')`;
  const exact = norm
    ? await rows<ProductCard>(sql`select ${cardColumns()} from products p ${cardJoins(locale)}
        where p.status = 'active' and (${normExpr(sql`p.sku`)} = ${norm}
          or exists (select 1 from product_aliases a where a.product_id = p.id and ${normExpr(sql`a.number`)} = ${norm}))
        order by p.sku limit 50`)
    : [];
  const exactIds = exact.map((p) => p.id);
  const like = `%${query}%`;
  const normLike = `%${norm}%`;
  const other = await rows<ProductCard>(sql`select ${cardColumns()} from products p ${cardJoins(locale)}
    where p.status = 'active'
      and p.id <> all(${`{${exactIds.join(",")}}`}::int[])
      and (coalesce(tl.name, tr.name) ilike ${like}
        ${norm.length >= 3 ? sql`or ${normExpr(sql`p.sku`)} like ${normLike}
        or exists (select 1 from product_aliases a where a.product_id = p.id and ${normExpr(sql`a.number`)} like ${normLike})` : sql``})
    order by p.sku limit 60`);
  return { exact, other };
}

export async function getProductBySlug(locale: ShopLocale, slug: string) {
  const [p] = await rows<ProductCard & {
    categorySlug: string | null; categoryName: string | null; locale: string | null;
    assemblySlug: string | null; assemblyName: string | null;
    shortDescription: string | null; description: string | null; specs: Record<string, string> | null;
    seoTitle: string | null; seoDescription: string | null;
    weightG: number | null; lengthMm: number | null; widthMm: number | null; heightMm: number | null;
    images: string[]; slugs: Record<string, string>;
  }>(sql`
    select ${cardColumns()},
      c.slug as "categorySlug", coalesce(ctl.name, ctr.name) as "categoryName",
      asm.slug as "assemblySlug", coalesce(atl.name, atr.name) as "assemblyName",
      coalesce(tl.short_description, tr.short_description) as "shortDescription",
      coalesce(tl.description, tr.description) as description,
      coalesce(tl.specs, tr.specs) as specs,
      coalesce(tl.seo_title, tr.seo_title) as "seoTitle",
      coalesce(tl.seo_description, tr.seo_description) as "seoDescription",
      p.weight_g as "weightG", p.length_mm as "lengthMm", p.width_mm as "widthMm", p.height_mm as "heightMm",
      p.image_urls as images,
      (select jsonb_object_agg(t.locale, t.slug) from product_translations t where t.product_id = p.id) as slugs
    from products p ${cardJoins(locale)}
    left join categories c on c.id = p.category_id
    left join category_translations ctl on ctl.category_id = c.id and ctl.locale = ${locale}
    left join category_translations ctr on ctr.category_id = c.id and ctr.locale = 'ru'
    left join assemblies asm on asm.id = p.assembly_id
    left join assembly_translations atl on atl.assembly_id = asm.id and atl.locale = ${locale}
    left join assembly_translations atr on atr.assembly_id = asm.id and atr.locale = 'ru'
    where p.status = 'active' and exists (select 1 from product_translations t where t.product_id = p.id and t.slug = ${slug})
    limit 1`);
  if (!p) return null;

  const [aliases, models, relations] = await Promise.all([
    rows<{ number: string; kind: string }>(sql`select number, kind from product_aliases where product_id = ${p.id} order by id`),
    rows<{ id: number; make: string; modelName: string }>(sql`
      select m.id, m.make, m.model_name as "modelName" from product_compatibility pc
      join equipment_models m on m.id = pc.equipment_model_id where pc.product_id = ${p.id} order by m.make, m.model_name`),
    // Analogs work both ways; other relations are read from this product.
    rows<ProductCard & { kind: string }>(sql`
      select r.kind, ${cardColumns()} from (
        select to_product_id as pid, kind, sort_order from product_relations where from_product_id = ${p.id}
        union
        select from_product_id, kind, sort_order from product_relations where to_product_id = ${p.id} and kind = 'analog'
      ) r join products p on p.id = r.pid ${cardJoins(locale)}
      where p.status = 'active'
      order by r.kind, r.sort_order, p.sku`),
  ]);
  const byKind = (k: string) => {
    const seen = new Set<number>();
    return relations.filter((r) => r.kind === k && !seen.has(r.id) && seen.add(r.id));
  };
  return {
    product: p,
    oem: aliases.filter((a) => a.kind === "oem").map((a) => a.number),
    interchange: aliases.filter((a) => a.kind === "interchange").map((a) => a.number),
    models,
    analogs: byKind("analog"),
    accessories: byKind("accessory"),
    kit: byKind("kit"),
    replaces: byKind("replaces"),
  };
}

/** Current data for cart lines. Unknown or inactive products are left out. */
export async function getCartProducts(locale: ShopLocale, ids: number[]) {
  const clean = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))].slice(0, 100);
  if (!clean.length) return [];
  return rows<ProductCard>(sql`select ${cardColumns()} from products p ${cardJoins(locale)}
    where p.status = 'active' and p.id = any(${`{${clean.join(",")}}`}::int[])`);
}

/** Current slug of an active product whose SKU ends an old slug, e.g. "old-name-nc-0001" -> NC-0001. */
export async function findProductSlugBySkuSuffix(locale: ShopLocale, slug: string): Promise<string | null> {
  const m = slug.toLowerCase().match(/-([a-z]+-\d+)$/);
  if (!m) return null;
  const [row] = await rows<{ slug: string }>(sql`
    select coalesce(tl.slug, tr.slug) as slug from products p ${cardJoins(locale)}
    where p.status = 'active' and lower(p.sku) = ${m[1]} limit 1`);
  return row?.slug ?? null;
}
