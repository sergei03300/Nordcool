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
  page?: number;
}

/** Normalised part number: upper case, no spaces, dashes, dots or slashes. */
export const normalizeNumber = (v: string) => v.toUpperCase().replace(/[\s\-./]/g, "");

export async function listProducts(f: ProductListFilter) {
  const conds = [];
  if (f.status && (STATUSES as readonly string[]).includes(f.status)) conds.push(eq(s.products.status, f.status as ProductStatus));
  if (f.category) conds.push(eq(s.categories.slug, f.category));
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
