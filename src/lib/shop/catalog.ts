// Storefront data access. Only products with status "active" are visible in the shop.
// Texts fall back to Russian when a product has no translation for the requested locale.
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import type { ShopLocale } from "@/i18n/config";
import { normalizeNumber } from "@/lib/admin/products";
import { sortValues } from "@/lib/attributes";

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
  /** Characteristic filters: { code: [values] }; values of one code are OR-ed, codes are AND-ed. */
  specs?: Record<string, string[]>;
}

function baseConds(f: ListFilter): SQL[] {
  const conds: SQL[] = [sql`p.status = 'active'`];
  if (f.categorySlug) conds.push(sql`p.category_id = (select id from categories where slug = ${f.categorySlug})`);
  if (f.assemblySlug) conds.push(sql`p.assembly_id = (select id from assemblies where slug = ${f.assemblySlug})`);
  if (f.modelId) conds.push(sql`exists (select 1 from product_compatibility pc where pc.product_id = p.id and pc.equipment_model_id = ${f.modelId})`);
  return conds;
}

function specConds(specs: Record<string, string[]> = {}): SQL[] {
  return Object.entries(specs).map(([code, values]) => sql`exists (select 1 from product_attributes pa join attributes at on at.id = pa.attribute_id
    where pa.product_id = p.id and at.code = ${code} and pa.value in (${sql.join(values.map((v) => sql`${v}`), sql`, `)}))`);
}

export async function listProducts(locale: ShopLocale, f: ListFilter) {
  const where = sql.join([...baseConds(f), ...specConds(f.specs)], sql` and `);
  const page = Math.max(1, f.page ?? 1);
  const [items, [{ total }]] = await Promise.all([
    rows<ProductCard>(sql`select ${cardColumns()} from products p ${cardJoins(locale)}
      where ${where} order by p.stock_qty > 0 desc, p.sku limit ${SHOP_PAGE_SIZE} offset ${(page - 1) * SHOP_PAGE_SIZE}`),
    rows<{ total: number }>(sql`select count(*)::int as total from products p where ${where}`),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / SHOP_PAGE_SIZE)) };
}

export interface Facet {
  code: string;
  name: string;
  unit: string | null;
  values: { value: string; count: number; selected: boolean }[];
}

/**
 * Characteristic filters for a product list. Counts for one characteristic respect every other selected
 * filter but not its own, so customers can pick several values of the same characteristic.
 */
export async function listFacets(locale: ShopLocale, f: ListFilter): Promise<Facet[]> {
  const where = sql.join(baseConds(f), sql` and `);
  const data = await rows<{ productId: number; code: string; value: string; name: string; unit: string | null; kind: "number" | "text" }>(sql`
    select pa.product_id as "productId", at.code, pa.value, coalesce(tl.name, tr.name, at.code) as name, at.unit, at.kind
    from products p
    join product_attributes pa on pa.product_id = p.id
    join attributes at on at.id = pa.attribute_id and at.filterable
    left join attribute_translations tl on tl.attribute_id = at.id and tl.locale = ${locale}
    left join attribute_translations tr on tr.attribute_id = at.id and tr.locale = 'ru'
    where ${where}
    order by at.sort_order, at.id`);
  const selected = f.specs ?? {};
  const byProduct = new Map<number, Map<string, string>>();
  const defs = new Map<string, { name: string; unit: string | null; kind: "number" | "text" }>();
  for (const r of data) {
    if (!byProduct.has(r.productId)) byProduct.set(r.productId, new Map());
    byProduct.get(r.productId)!.set(r.code, r.value);
    if (!defs.has(r.code)) defs.set(r.code, { name: r.name, unit: r.unit, kind: r.kind });
  }
  const matches = (attrs: Map<string, string>, except: string) =>
    Object.entries(selected).every(([code, vals]) => code === except || vals.includes(attrs.get(code) ?? "\u0000"));
  const facets: Facet[] = [];
  for (const [code, def] of defs) {
    const counts = new Map<string, number>();
    for (const attrs of byProduct.values()) {
      const v = attrs.get(code);
      if (v !== undefined && matches(attrs, code)) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    for (const v of selected[code] ?? []) if (!counts.has(v)) counts.set(v, 0);
    if (counts.size === 0) continue;
    // A characteristic with one value for every product does not help to narrow the list.
    if (counts.size === 1 && !selected[code]) continue;
    facets.push({
      code, name: def.name, unit: def.unit,
      values: sortValues(def.kind, [...counts.keys()]).map((value) => ({ value, count: counts.get(value)!, selected: (selected[code] ?? []).includes(value) })),
    });
  }
  return facets;
}

export async function getProductAttributes(locale: ShopLocale, productId: number) {
  return rows<{ code: string; name: string; value: string; unit: string | null; filterable: boolean }>(sql`
    select at.code, coalesce(tl.name, tr.name, at.code) as name, pa.value, at.unit, at.filterable
    from product_attributes pa join attributes at on at.id = pa.attribute_id
    left join attribute_translations tl on tl.attribute_id = at.id and tl.locale = ${locale}
    left join attribute_translations tr on tr.attribute_id = at.id and tr.locale = 'ru'
    where pa.product_id = ${productId}
    order by at.sort_order, at.id`);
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
    shortDescription: string | null; description: string | null;
    seoTitle: string | null; seoDescription: string | null;
    weightG: number | null; lengthMm: number | null; widthMm: number | null; heightMm: number | null;
    images: string[]; slugs: Record<string, string>;
  }>(sql`
    select ${cardColumns()},
      c.slug as "categorySlug", coalesce(ctl.name, ctr.name) as "categoryName",
      asm.slug as "assemblySlug", coalesce(atl.name, atr.name) as "assemblyName",
      coalesce(tl.short_description, tr.short_description) as "shortDescription",
      coalesce(tl.description, tr.description) as description,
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

/** Accessories and kit parts of the given products that are not among them: "bought together" in the cart. */
export async function getCartSuggestions(locale: ShopLocale, ids: number[], limit = 4) {
  const clean = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))].slice(0, 100);
  if (!clean.length) return [];
  const arr = `{${clean.join(",")}}`;
  return rows<ProductCard>(sql`select ${cardColumns()} from products p ${cardJoins(locale)}
    where p.status = 'active' and p.id <> all(${arr}::int[])
      and p.id in (select r.to_product_id from product_relations r where r.kind in ('accessory', 'kit') and r.from_product_id = any(${arr}::int[]))
    order by p.stock_qty > 0 desc, p.sku limit ${limit}`);
}
