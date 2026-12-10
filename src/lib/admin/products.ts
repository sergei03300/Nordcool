// Data access for the admin area. Server-side only.
import { and, asc, count, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";

export const PAGE_SIZE = 50;
export type ProductStatus = (typeof s.productStatus.enumValues)[number];
export const STATUSES = s.productStatus.enumValues;

export interface ProductListFilter {
  q?: string;
  status?: string;
  category?: string;
  issue?: string;
  page?: number;
}

/** Card quality problems, shared by the product list filter and the overview page. Expects alias p for products. */
export const PRODUCT_ISSUES = {
  no_photo: { label: "Без фото", where: sql`jsonb_array_length(p.image_urls) = 0` },
  no_pl: { label: "Без польской карточки", where: sql`not exists (select 1 from product_translations t where t.product_id = p.id and t.locale = 'pl')` },
  no_description: { label: "Без описания", where: sql`not exists (select 1 from product_translations t where t.product_id = p.id and coalesce(t.description, '') <> '')` },
  no_specs: { label: "Без характеристик", where: sql`not exists (select 1 from product_attributes pa where pa.product_id = p.id)` },
  no_models: { label: "Без совместимых моделей", where: sql`not exists (select 1 from product_compatibility pc where pc.product_id = p.id)` },
  no_assembly: { label: "Без узла", where: sql`p.assembly_id is null` },
  no_cost: { label: "Без себестоимости", where: sql`p.landed_cost_pln is null` },
  no_weight: { label: "Без веса", where: sql`p.weight_g is null` },
  out_of_stock: { label: "Нет в наличии", where: sql`p.stock_qty <= 0` },
} as const;
export type ProductIssue = keyof typeof PRODUCT_ISSUES;
export const isProductIssue = (v: string): v is ProductIssue => v in PRODUCT_ISSUES;

export async function countIssues(): Promise<Record<ProductIssue, number>> {
  const cols = Object.entries(PRODUCT_ISSUES).map(([k, v]) => sql`count(*) filter (where ${v.where})::int as ${sql.identifier(k)}`);
  const [row] = (await db.execute(sql`select ${sql.join(cols, sql`, `)} from products p where p.status <> 'archived'`)).rows;
  return row as Record<ProductIssue, number>;
}

/** Normalised part number: upper case, no spaces, dashes, dots or slashes. */
export const normalizeNumber = (v: string) => v.toUpperCase().replace(/[\s\-./]/g, "");

export async function listProducts(f: ProductListFilter) {
  const conds = [];
  if (f.status && (STATUSES as readonly string[]).includes(f.status)) conds.push(eq(s.products.status, f.status as ProductStatus));
  if (f.category) conds.push(eq(s.categories.slug, f.category));
  if (f.issue && isProductIssue(f.issue)) {
    conds.push(sql`exists (select 1 from products p where p.id = ${s.products.id} and ${PRODUCT_ISSUES[f.issue].where})`);
  }
  const q = f.q?.trim();
  if (q) {
    const like = `%${q}%`;
    const norm = `%${normalizeNumber(q)}%`;
    conds.push(
      or(
        ilike(s.products.sku, like),
        ilike(s.productTranslations.name, like),
        sql`exists (select 1 from ${s.productAliases} a where a.product_id = ${s.products.id}
              and regexp_replace(upper(a.number), '[\\s\\-./]', '', 'g') like ${norm})`,
      ),
    );
  }
  const where = conds.length ? and(...conds) : undefined;
  const page = Math.max(1, f.page ?? 1);

  const base = db
    .select({
      id: s.products.id,
      sku: s.products.sku,
      status: s.products.status,
      name: s.productTranslations.name,
      category: s.categories.slug,
      stockQty: s.products.stockQty,
      priceGrossPln: s.products.priceGrossPln,
      competitorPricePln: s.products.competitorPricePln,
      landedCostPln: s.products.landedCostPln,
      hasPl: sql<boolean>`exists (select 1 from ${s.productTranslations} t where t.product_id = ${s.products.id} and t.locale = 'pl')`,
      oem: sql<string>`(select string_agg(a.number, ', ') from ${s.productAliases} a where a.product_id = ${s.products.id} and a.kind = 'oem')`,
    })
    .from(s.products)
    .leftJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.products.id), eq(s.productTranslations.locale, "ru")))
    .leftJoin(s.categories, eq(s.categories.id, s.products.categoryId));

  const [items, [{ total }]] = await Promise.all([
    base.where(where).orderBy(asc(s.products.sku)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db
      .select({ total: count() })
      .from(s.products)
      .leftJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.products.id), eq(s.productTranslations.locale, "ru")))
      .leftJoin(s.categories, eq(s.categories.id, s.products.categoryId))
      .where(where),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function listCategories() {
  return db
    .select({ id: s.categories.id, slug: s.categories.slug, name: s.categoryTranslations.name })
    .from(s.categories)
    .leftJoin(s.categoryTranslations, and(eq(s.categoryTranslations.categoryId, s.categories.id), eq(s.categoryTranslations.locale, "ru")))
    .orderBy(asc(s.categories.sortOrder));
}

export async function listAssemblies() {
  return db
    .select({ id: s.assemblies.id, slug: s.assemblies.slug, name: s.assemblyTranslations.name })
    .from(s.assemblies)
    .leftJoin(s.assemblyTranslations, and(eq(s.assemblyTranslations.assemblyId, s.assemblies.id), eq(s.assemblyTranslations.locale, "ru")))
    .orderBy(asc(s.assemblies.sortOrder));
}

export async function listAttributes() {
  return (await db.execute(sql`
    select a.id, a.code, a.kind, a.unit, a.filterable, a.sort_order as "sortOrder",
      max(t.name) filter (where t.locale = 'ru') as "nameRu", max(t.name) filter (where t.locale = 'pl') as "namePl",
      (select count(*)::int from product_attributes pa where pa.attribute_id = a.id) as count
    from attributes a left join attribute_translations t on t.attribute_id = a.id
    group by a.id order by a.sort_order, a.id`)).rows as {
      id: number; code: string; kind: "number" | "text"; unit: string | null; filterable: boolean; sortOrder: number;
      nameRu: string | null; namePl: string | null; count: number;
    }[];
}

export async function listEquipmentModels() {
  return db.select().from(s.equipmentModels).orderBy(asc(s.equipmentModels.make), asc(s.equipmentModels.modelName));
}

export async function getProduct(id: number) {
  const [product] = await db.select().from(s.products).where(eq(s.products.id, id));
  if (!product) return null;
  const [translations, aliases, compat, relations, attrs] = await Promise.all([
    db.select().from(s.productTranslations).where(eq(s.productTranslations.productId, id)),
    db.select().from(s.productAliases).where(eq(s.productAliases.productId, id)).orderBy(asc(s.productAliases.id)),
    db.select({ id: s.productCompatibility.equipmentModelId }).from(s.productCompatibility).where(eq(s.productCompatibility.productId, id)),
    db
      .select({ kind: s.productRelations.kind, sku: s.products.sku, sortOrder: s.productRelations.sortOrder })
      .from(s.productRelations)
      .innerJoin(s.products, eq(s.products.id, s.productRelations.toProductId))
      .where(eq(s.productRelations.fromProductId, id))
      .orderBy(asc(s.productRelations.sortOrder)),
    db.select({ attributeId: s.productAttributes.attributeId, value: s.productAttributes.value })
      .from(s.productAttributes).where(eq(s.productAttributes.productId, id)),
  ]);
  return {
    product,
    translations: Object.fromEntries(translations.map((t) => [t.locale, t])),
    aliases,
    modelIds: new Set(compat.map((c) => c.id)),
    relations,
    attributeValues: Object.fromEntries(attrs.map((a) => [a.attributeId, a.value])) as Record<number, string>,
  };
}

export async function productIdsBySku(skus: string[]) {
  if (!skus.length) return new Map<string, number>();
  const rows = await db.select({ id: s.products.id, sku: s.products.sku }).from(s.products).where(inArray(s.products.sku, skus));
  return new Map(rows.map((r) => [r.sku, r.id]));
}

export async function countByStatus() {
  const rows = await db.select({ status: s.products.status, n: count() }).from(s.products).groupBy(s.products.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<ProductStatus, number>>;
}
