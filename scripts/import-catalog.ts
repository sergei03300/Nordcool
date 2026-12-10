// Imports data/catalog.csv into the database. Idempotent: replaces catalog data on each run.
// Run: npx tsx scripts/import-catalog.ts
import "dotenv/config";
import { readFileSync } from "node:fs";
import { db } from "../src/db";
import * as s from "../src/db/schema";
import { sql, eq } from "drizzle-orm";
import { quotePrice } from "../src/lib/pricing";

// Minimal CSV parser for quoted fields (no external dependency).
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9а-яё]+/gi, "-").replace(/^-|-$/g, "").slice(0, 150) || "item";

async function main() {
  const file = process.argv[2] ?? "data/catalog.csv";
  const rows = parseCsv(readFileSync(file, "utf-8"));
  console.log("rows:", rows.length);

  await db.execute(sql`TRUNCATE products, brands, categories, equipment_models, product_compatibility, product_relations, product_aliases, product_translations, category_translations RESTART IDENTITY CASCADE`);

  // Brand: our own
  const [brand] = await db.insert(s.brands).values({ slug: "nordcool", name: "NORDCOOL" }).returning();

  // Categories
  const catNames: Record<string, string> = {
    "urgent-repair": "Срочный ремонт",
    "service-consumables": "Расходники для ТО",
    "body-overhaul": "Корпус и капремонт",
  };
  const catIds = new Map<string, number>();
  let order = 0;
  for (const [slug, name] of Object.entries(catNames)) {
    const [c] = await db.insert(s.categories).values({ slug, sortOrder: order++ }).returning();
    catIds.set(slug, c.id);
    await db.insert(s.categoryTranslations).values({ categoryId: c.id, locale: "ru", name });
  }

  // Equipment models
  const modelIds = new Map<string, number>();
  const allModels = new Set<string>();
  for (const r of rows) for (const p of r.equipment_models.split(";").filter(Boolean)) allModels.add(p);
  for (const key of allModels) {
    const [make, ...rest] = key.split("|");
    const modelName = rest.join("|");
    const [m] = await db.insert(s.equipmentModels).values({ make, modelName }).returning();
    modelIds.set(key, m.id);
  }

  // Products
  const productIds = new Map<string, number>();
  for (const r of rows) {
    const q = quotePrice(r.competitor_net_pln);
    const [p] = await db.insert(s.products).values({
      sku: r.sku,
      status: "draft",
      brandId: brand.id,
      categoryId: catIds.get(r.category_slug),
      priceGrossPln: q.ourGrossPln,
      vatRate: r.vat_rate || "23",
      competitorName: "tk.istore.pl",
      competitorPricePln: r.competitor_net_pln,
      competitorCheckedAt: new Date("2026-12-10T00:00:00Z"),
      stockQty: Number(r.stock_qty) || 0,
      weightG: r.weight_g ? Number(r.weight_g) : null,
    }).returning();
    productIds.set(r.sku, p.id);

    const name = r.name_ru || r.sku;
    await db.insert(s.productTranslations).values({
      productId: p.id,
      locale: "ru",
      slug: `${slugify(name)}-${r.sku.toLowerCase()}`,
      name,
    });

    for (const oem of r.oem_numbers.split(";").map((x) => x.trim()).filter(Boolean)) {
      await db.insert(s.productAliases).values({ productId: p.id, number: oem, kind: "oem" });
    }
    for (const key of r.equipment_models.split(";").filter(Boolean)) {
      const mid = modelIds.get(key);
      if (mid) await db.insert(s.productCompatibility).values({ productId: p.id, equipmentModelId: mid }).onConflictDoNothing();
    }
  }

  const n = (await db.execute(sql`SELECT count(*)::int AS n FROM products`)).rows[0].n;
  const m = (await db.execute(sql`SELECT count(*)::int AS m FROM product_compatibility`)).rows[0].m;
  const a = (await db.execute(sql`SELECT count(*)::int AS a FROM product_aliases`)).rows[0].a;
  console.log("products in DB:", n, "compatibility rows:", m, "oem aliases:", a, "models:", modelIds.size);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => process.exit(0));
