// Catalog import as an update by SKU. Used by scripts/import-catalog.ts and the admin CSV upload.
//
// Rules (safe for a live shop):
// - Products are matched by SKU. New SKUs are created, known SKUs are updated. Nothing is deleted:
//   orders, photos uploaded in the admin and hand-made edits stay.
// - An EMPTY cell keeps the current value of an existing product (names, descriptions, numbers, models,
//   relations, photos, weight, dimensions, stock, status, assembly, cost, characteristics).
//   A filled cell replaces it. Characteristics (specs) are merged per code.
// - Optional: archiveMissing sets status "archived" for products that are not in the file (full catalog files).
// - Categories and assemblies from the defaults are created when missing; names edited in the admin stay.
// - The price is recalculated from the competitor price and the landed cost (never below cost).
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { normalizeAttrValue, parseSpecs } from "./attributes";
import { ASSEMBLIES, CATEGORIES, landedCostFor, slugify, splitList } from "./catalog";
import { quotePrice } from "./pricing";

export const COMPETITOR = "tk.istore.pl";

export interface ImportOptions {
  /** Landed cost per SKU from data/prices.csv, used when the file has no landed_cost_pln. */
  costs?: Map<string, number>;
  archiveMissing?: boolean;
  competitorCheckedAt?: Date;
}

export interface ImportStats {
  created: number;
  updated: number;
  archived: number;
  errors: string[];
}

type Row = Record<string, string>;
const int = (v: string | undefined) => (v ? Number(v) : null);
const filled = (v: string | undefined): v is string => Boolean(v && v.trim());

/** Checks the specs column against the characteristics dictionary. Returns errors; nothing is written. */
export async function checkSpecs(rows: Row[]): Promise<string[]> {
  const defs = new Map((await db.select().from(s.attributes)).map((a) => [a.code, a]));
  const errors: string[] = [];
  for (const r of rows) {
    for (const [code, raw] of parseSpecs(r.specs ?? "").pairs) {
      const def = defs.get(code);
      if (!def) errors.push(`${r.sku}: неизвестная характеристика ${code} (создайте её в «Характеристиках»)`);
      else if ("error" in normalizeAttrValue(def.kind, raw)) errors.push(`${r.sku}: ${code}: ${(normalizeAttrValue(def.kind, raw) as { error: string }).error}`);
    }
  }
  return errors;
}

/** Validation context from the database: existing SKUs, categories and assemblies. */
export async function dbValidationContext() {
  const [skus, cats, asms] = await Promise.all([
    db.select({ sku: s.products.sku }).from(s.products),
    db.select({ slug: s.categories.slug }).from(s.categories),
    db.select({ slug: s.assemblies.slug }).from(s.assemblies),
  ]);
  return {
    knownSkus: new Set(skus.map((x) => x.sku)),
    categories: new Set(cats.map((x) => x.slug)),
    assemblies: new Set(asms.map((x) => x.slug)),
  };
}

export async function importCatalog(rows: Row[], opts: ImportOptions = {}): Promise<ImportStats> {
  const specErrors = await checkSpecs(rows);
  if (specErrors.length) return { created: 0, updated: 0, archived: 0, errors: specErrors };
  const checkedAt = opts.competitorCheckedAt ?? new Date();
  let created = 0, updated = 0, archived = 0;

  await db.transaction(async (tx) => {
    // Reference data: create what is missing, keep what the admin edited.
    let order = 0;
    for (const [slug, names] of Object.entries(CATEGORIES)) {
      const [c] = await tx.insert(s.categories).values({ slug, sortOrder: order++ }).onConflictDoNothing().returning({ id: s.categories.id });
      if (c) await tx.insert(s.categoryTranslations).values([{ categoryId: c.id, locale: "ru", name: names.ru }, { categoryId: c.id, locale: "pl", name: names.pl }]);
    }
    order = 0;
    for (const [slug, names] of Object.entries(ASSEMBLIES)) {
      const [a] = await tx.insert(s.assemblies).values({ slug, sortOrder: order++ }).onConflictDoNothing().returning({ id: s.assemblies.id });
      if (a) await tx.insert(s.assemblyTranslations).values([{ assemblyId: a.id, locale: "ru", name: names.ru }, { assemblyId: a.id, locale: "pl", name: names.pl }]);
    }
    const catIds = new Map((await tx.select({ id: s.categories.id, slug: s.categories.slug }).from(s.categories)).map((c) => [c.slug, c.id]));
    const asmIds = new Map((await tx.select({ id: s.assemblies.id, slug: s.assemblies.slug }).from(s.assemblies)).map((a) => [a.slug, a.id]));

    for (const name of new Set(rows.map((r) => r.brand).filter(filled))) {
      await tx.insert(s.brands).values({ slug: slugify(name), name }).onConflictDoNothing();
    }
    if (!rows.every((r) => filled(r.brand))) await tx.insert(s.brands).values({ slug: "nordcool", name: "NORDCOOL" }).onConflictDoNothing();
    const brandIds = new Map((await tx.select({ id: s.brands.id, name: s.brands.name }).from(s.brands)).map((b) => [b.name, b.id]));

    for (const key of new Set(rows.flatMap((r) => splitList(r.equipment_models)))) {
      const [make, ...rest] = key.split("|");
      await tx.insert(s.equipmentModels).values({ make: make.trim(), modelName: rest.join("|").trim() }).onConflictDoNothing();
    }
    const modelIds = new Map((await tx.select().from(s.equipmentModels)).map((m) => [`${m.make}|${m.modelName}`, m.id]));
    const attrDefs = new Map((await tx.select().from(s.attributes)).map((a) => [a.code, a]));

    const existing = new Map((await tx.select().from(s.products).where(inArray(s.products.sku, rows.map((r) => r.sku)))).map((p) => [p.sku, p]));
    const productIds = new Map<string, number>();

    for (const r of rows) {
      const cur = existing.get(r.sku);
      const vat = filled(r.vat_rate) ? r.vat_rate : cur ? String(Number(cur.vatRate)) : "23";
      const costRaw = landedCostFor(r, opts.costs);
      const cost = filled(costRaw) ? costRaw : cur?.landedCostPln ?? null;
      const q = quotePrice(r.competitor_net_pln, Number(vat), cost);
      const images = splitList(r.image_urls);
      const values = {
        status: (filled(r.status) ? r.status : cur?.status ?? "draft") as "draft" | "active" | "archived",
        brandId: filled(r.brand) ? brandIds.get(r.brand)! : cur?.brandId ?? brandIds.get("NORDCOOL")!,
        categoryId: catIds.get(r.category_slug) ?? cur?.categoryId ?? null,
        assemblyId: filled(r.assembly_slug) ? asmIds.get(r.assembly_slug) ?? null : cur?.assemblyId ?? null,
        priceGrossPln: q.ourGrossPln,
        vatRate: vat,
        competitorName: COMPETITOR,
        competitorPricePln: q.competitorNetPln,
        competitorCheckedAt: checkedAt,
        landedCostPln: cost,
        stockQty: filled(r.stock_qty) ? Number(r.stock_qty) || 0 : cur?.stockQty ?? 0,
        weightG: filled(r.weight_g) ? int(r.weight_g) : cur?.weightG ?? null,
        lengthMm: filled(r.length_mm) ? int(r.length_mm) : cur?.lengthMm ?? null,
        widthMm: filled(r.width_mm) ? int(r.width_mm) : cur?.widthMm ?? null,
        heightMm: filled(r.height_mm) ? int(r.height_mm) : cur?.heightMm ?? null,
        imageUrls: images.length ? images : cur?.imageUrls ?? [],
        updatedAt: new Date(),
      };
      let id: number;
      if (cur) {
        await tx.update(s.products).set(values).where(eq(s.products.id, cur.id));
        id = cur.id;
        updated++;
      } else {
        id = (await tx.insert(s.products).values({ sku: r.sku, ...values }).returning({ id: s.products.id }))[0].id;
        created++;
      }
      productIds.set(r.sku, id);

      // Texts: Russian falls back to the Polish name; an empty cell keeps the current text.
      const texts = [
        { locale: "ru", name: r.name_ru || r.name_pl, short: r.short_description_ru, desc: r.description_ru },
        { locale: "pl", name: r.name_pl, short: r.short_description_pl, desc: r.description_pl },
      ];
      for (const t of texts) {
        const [ex] = await tx.select().from(s.productTranslations)
          .where(and(eq(s.productTranslations.productId, id), eq(s.productTranslations.locale, t.locale)));
        if (ex) {
          await tx.update(s.productTranslations).set({
            name: filled(t.name) ? t.name : ex.name,
            shortDescription: filled(t.short) ? t.short : ex.shortDescription,
            description: filled(t.desc) ? t.desc : ex.description,
          }).where(and(eq(s.productTranslations.productId, id), eq(s.productTranslations.locale, t.locale)));
        } else if (filled(t.name)) {
          await tx.insert(s.productTranslations).values({
            productId: id, locale: t.locale, slug: `${slugify(t.name)}-${r.sku.toLowerCase()}`, name: t.name,
            shortDescription: t.short || null, description: t.desc || null,
          });
        }
      }

      for (const [col, kind] of [["oem_numbers", "oem"], ["interchange_numbers", "interchange"]] as const) {
        const numbers = splitList(r[col]);
        if (!numbers.length) continue;
        await tx.delete(s.productAliases).where(and(eq(s.productAliases.productId, id), eq(s.productAliases.kind, kind)));
        await tx.insert(s.productAliases).values(numbers.map((number) => ({ productId: id, number, kind })));
      }

      const models = splitList(r.equipment_models);
      if (models.length) {
        await tx.delete(s.productCompatibility).where(eq(s.productCompatibility.productId, id));
        await tx.insert(s.productCompatibility).values([...new Set(models.map((k) => modelIds.get(k.split("|").map((x) => x.trim()).join("|"))!))]
          .map((equipmentModelId) => ({ productId: id, equipmentModelId })));
      }

      for (const [code, raw] of parseSpecs(r.specs ?? "").pairs) {
        const def = attrDefs.get(code)!;
        const n = normalizeAttrValue(def.kind, raw) as { value: string; valueNum: string | null };
        await tx.insert(s.productAttributes).values({ productId: id, attributeId: def.id, ...n })
          .onConflictDoUpdate({ target: [s.productAttributes.productId, s.productAttributes.attributeId], set: n });
      }
    }

    // Relations after every product exists. A filled cell replaces that kind of relation.
    const skusNeeded = new Set(rows.flatMap((r) => [...splitList(r.analog_skus), ...splitList(r.accessory_skus), ...splitList(r.kit_skus)]));
    const refIds = new Map((await tx.select({ id: s.products.id, sku: s.products.sku }).from(s.products)
      .where(inArray(s.products.sku, [...skusNeeded, ""]))).map((p) => [p.sku, p.id]));
    for (const r of rows) {
      for (const [col, kind] of [["analog_skus", "analog"], ["accessory_skus", "accessory"], ["kit_skus", "kit"]] as const) {
        const refs = splitList(r[col]);
        if (!refs.length) continue;
        const from = productIds.get(r.sku)!;
        await tx.delete(s.productRelations).where(and(eq(s.productRelations.fromProductId, from), eq(s.productRelations.kind, kind)));
        await tx.insert(s.productRelations).values(refs.map((ref, i) => ({ fromProductId: from, toProductId: refIds.get(ref)!, kind, sortOrder: i })))
          .onConflictDoNothing();
      }
    }

    if (opts.archiveMissing) {
      const res = await tx.update(s.products).set({ status: "archived", updatedAt: new Date() })
        .where(and(notInArray(s.products.sku, rows.map((r) => r.sku)), sql`${s.products.status} <> 'archived'`))
        .returning({ id: s.products.id });
      archived = res.length;
    }
  });

  return { created, updated, archived, errors: [] };
}
