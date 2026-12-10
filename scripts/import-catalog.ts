// Imports data/catalog.csv into the database. Idempotent: replaces catalog data on each run.
// Runs the validation first (scripts/validate-catalog.ts) and stops if the file has errors.
// Run: npx tsx scripts/import-catalog.ts [path/to/catalog.csv]
import "dotenv/config";
import { sql } from "drizzle-orm";
import { db } from "../src/db";
import * as s from "../src/db/schema";
import { ASSEMBLIES, CATEGORIES, landedCostFor, slugify, splitList } from "../src/lib/catalog";
import { normalizeAttrValue, parseSpecs } from "../src/lib/attributes";
import { quotePrice } from "../src/lib/pricing";
import { loadLandedCost, runValidation } from "./validate-catalog";

const COMPETITOR = "tk.istore.pl";
const COMPETITOR_CHECKED_AT = new Date("2026-12-10T00:00:00Z");

const int = (v: string) => (v ? Number(v) : null);

async function main() {
  const file = process.argv[2] ?? "data/catalog.csv";
  const { rows, result } = runValidation(file);
  if (result.errors) {
    console.error(`Import stopped: ${result.errors} errors. See docs/CATALOG_VALIDATION.md.`);
    process.exit(1);
  }

  const costs = loadLandedCost();

  // Characteristics: the dictionary lives in the database (/admin/attributes) and survives the import.
  const attrDefs = new Map((await db.select().from(s.attributes)).map((a) => [a.code, a]));
  const specErrors: string[] = [];
  const specsBySku = new Map<string, { attributeId: number; value: string; valueNum: string | null }[]>();
  for (const r of rows) {
    const vals = [];
    for (const [code, raw] of parseSpecs(r.specs ?? "").pairs) {
      const def = attrDefs.get(code);
      if (!def) { specErrors.push(`${r.sku}: неизвестная характеристика ${code} (создайте её в /admin/attributes)`); continue; }
      const n = normalizeAttrValue(def.kind, raw);
      if ("error" in n) specErrors.push(`${r.sku}: ${code}: ${n.error}`);
      else vals.push({ attributeId: def.id, ...n });
    }
    specsBySku.set(r.sku, vals);
  }
  if (specErrors.length) {
    console.error(`Import stopped: ${specErrors.length} errors in specs:\n` + specErrors.slice(0, 30).join("\n"));
    process.exit(1);
  }
  await db.transaction(async (tx) => {
    await tx.execute(sql`TRUNCATE products, brands, categories, assemblies, assembly_translations, equipment_models, product_compatibility, product_relations, product_aliases, product_translations, category_translations RESTART IDENTITY CASCADE`);

    // Brands from the catalog (our own brand: NORDCOOL).
    const brandIds = new Map<string, number>();
    for (const name of new Set(rows.map((r) => r.brand || "NORDCOOL"))) {
      const [b] = await tx.insert(s.brands).values({ slug: slugify(name), name }).returning();
      brandIds.set(name, b.id);
    }

    const catIds = new Map<string, number>();
    let order = 0;
    for (const [slug, names] of Object.entries(CATEGORIES)) {
      const [c] = await tx.insert(s.categories).values({ slug, sortOrder: order++ }).returning();
      catIds.set(slug, c.id);
      await tx.insert(s.categoryTranslations).values([
        { categoryId: c.id, locale: "ru", name: names.ru },
        { categoryId: c.id, locale: "pl", name: names.pl },
      ]);
    }

    const assemblyIds = new Map<string, number>();
    order = 0;
    for (const [slug, names] of Object.entries(ASSEMBLIES)) {
      const [a] = await tx.insert(s.assemblies).values({ slug, sortOrder: order++ }).returning();
      assemblyIds.set(slug, a.id);
      await tx.insert(s.assemblyTranslations).values([
        { assemblyId: a.id, locale: "ru", name: names.ru },
        { assemblyId: a.id, locale: "pl", name: names.pl },
      ]);
    }

    const modelIds = new Map<string, number>();
    for (const key of new Set(rows.flatMap((r) => splitList(r.equipment_models)))) {
      const [make, ...rest] = key.split("|");
      const [m] = await tx.insert(s.equipmentModels).values({ make: make.trim(), modelName: rest.join("|").trim() }).returning();
      modelIds.set(key, m.id);
    }

    const productIds = new Map<string, number>();
    for (const r of rows) {
      const vat = r.vat_rate || "23";
      const cost = landedCostFor(r, costs) || null;
      const q = quotePrice(r.competitor_net_pln, Number(vat), cost);
      const [p] = await tx.insert(s.products).values({
        sku: r.sku,
        status: (r.status || "draft") as "draft" | "active" | "archived",
        brandId: brandIds.get(r.brand || "NORDCOOL"),
        categoryId: catIds.get(r.category_slug),
        assemblyId: r.assembly_slug ? assemblyIds.get(r.assembly_slug) : null,
        priceGrossPln: q.ourGrossPln,
        vatRate: vat,
        competitorName: COMPETITOR,
        competitorPricePln: q.competitorNetPln,
        competitorCheckedAt: COMPETITOR_CHECKED_AT,
        landedCostPln: cost,
        stockQty: Number(r.stock_qty) || 0,
        weightG: int(r.weight_g),
        lengthMm: int(r.length_mm),
        widthMm: int(r.width_mm),
        heightMm: int(r.height_mm),
        imageUrls: splitList(r.image_urls),
      }).returning();
      productIds.set(r.sku, p.id);
      const specs = specsBySku.get(r.sku) ?? [];
      if (specs.length) await tx.insert(s.productAttributes).values(specs.map((v) => ({ productId: p.id, ...v })));

      // Russian always gets a card (falls back to the Polish name); Polish only when it has a name.
      const translations = [
        { locale: "ru", name: r.name_ru || r.name_pl, short: r.short_description_ru, desc: r.description_ru },
        { locale: "pl", name: r.name_pl, short: r.short_description_pl, desc: r.description_pl },
      ].filter((t) => t.name);
      for (const t of translations) {
        await tx.insert(s.productTranslations).values({
          productId: p.id,
          locale: t.locale,
          slug: `${slugify(t.name)}-${r.sku.toLowerCase()}`,
          name: t.name,
          shortDescription: t.short || null,
          description: t.desc || null,
        });
      }

      const aliases = [
        ...splitList(r.oem_numbers).map((number) => ({ productId: p.id, number, kind: "oem" as const })),
        ...splitList(r.interchange_numbers).map((number) => ({ productId: p.id, number, kind: "interchange" as const })),
      ];
      if (aliases.length) await tx.insert(s.productAliases).values(aliases);

      for (const key of splitList(r.equipment_models)) {
        await tx.insert(s.productCompatibility).values({ productId: p.id, equipmentModelId: modelIds.get(key)! }).onConflictDoNothing();
      }
    }

    // Relations need every product inserted first.
    const kinds = [["analog_skus", "analog"], ["accessory_skus", "accessory"], ["kit_skus", "kit"]] as const;
    for (const r of rows) {
      for (const [col, kind] of kinds) {
        let sortOrder = 0;
        for (const ref of splitList(r[col])) {
          await tx.insert(s.productRelations).values({
            fromProductId: productIds.get(r.sku)!,
            toProductId: productIds.get(ref)!,
            kind,
            sortOrder: sortOrder++,
          }).onConflictDoNothing();
        }
      }
    }
  });

  const count = async (table: string) =>
    (await db.execute(sql.raw(`SELECT count(*)::int AS n FROM ${table}`))).rows[0].n;
  console.log(
    "products:", await count("products"),
    "translations:", await count("product_translations"),
    "aliases:", await count("product_aliases"),
    "compatibility:", await count("product_compatibility"),
    "relations:", await count("product_relations"),
    "models:", await count("equipment_models"),
    "assemblies:", await count("assemblies"),
  );
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => process.exit(0));
