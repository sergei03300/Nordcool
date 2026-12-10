// TEST DATA ONLY. Not real parts or prices. Used to check the schema and queries.
import "dotenv/config";
import { db } from "../src/db";
import * as s from "../src/db/schema";
import { eq, sql } from "drizzle-orm";

async function main() {
  await db.execute(sql`TRUNCATE products, brands, categories, equipment_models, articles, orders RESTART IDENTITY CASCADE`);

  const [brand] = await db.insert(s.brands).values({ slug: "test-brand", name: "TEST BRAND" }).returning();
  const [cat] = await db.insert(s.categories).values({ slug: "filters" }).returning();
  await db.insert(s.categoryTranslations).values([
    { categoryId: cat.id, locale: "ru", name: "Фильтры" },
    { categoryId: cat.id, locale: "pl", name: "Filtry" },
  ]);

  const models = await db
    .insert(s.equipmentModels)
    .values([
      { make: "Thermo King", series: "TEST", modelName: "TEST-MODEL-1" },
      { make: "Carrier Transicold", series: "TEST", modelName: "TEST-MODEL-2" },
    ])
    .returning();

  const prods = await db
    .insert(s.products)
    .values([
      { sku: "TEST-001", brandId: brand.id, categoryId: cat.id, status: "active", priceGrossPln: "100.00", stockQty: 5 },
      { sku: "TEST-002", brandId: brand.id, categoryId: cat.id, status: "active", priceGrossPln: "90.00", stockQty: 2 },
      { sku: "TEST-003", brandId: brand.id, categoryId: cat.id, status: "active", priceGrossPln: "20.00", stockQty: 9 },
    ])
    .returning();

  await db.insert(s.productTranslations).values([
    { productId: prods[0].id, locale: "ru", slug: "test-filtr-1", name: "Тестовый фильтр 1" },
    { productId: prods[0].id, locale: "pl", slug: "test-filtr-1", name: "Testowy filtr 1" },
    { productId: prods[1].id, locale: "ru", slug: "test-filtr-2", name: "Тестовый фильтр 2" },
    { productId: prods[2].id, locale: "ru", slug: "test-kabel", name: "Тестовый кабель" },
  ]);

  await db.insert(s.productAliases).values([
    { productId: prods[0].id, number: "OEM-TEST-111", kind: "oem" },
    { productId: prods[1].id, number: "OEM-TEST-111", kind: "interchange" },
  ]);

  await db.insert(s.productCompatibility).values([
    { productId: prods[0].id, equipmentModelId: models[0].id },
    { productId: prods[1].id, equipmentModelId: models[0].id },
    { productId: prods[1].id, equipmentModelId: models[1].id },
  ]);

  await db.insert(s.productRelations).values([
    { fromProductId: prods[0].id, toProductId: prods[1].id, kind: "analog", sortOrder: 1 },
    { fromProductId: prods[0].id, toProductId: prods[2].id, kind: "accessory", sortOrder: 2 },
  ]);

  // Check: search by any number, then load related products.
  const found = await db
    .select({ productId: s.productAliases.productId })
    .from(s.productAliases)
    .where(eq(s.productAliases.number, "OEM-TEST-111"));
  const ids = [...new Set(found.map((f) => f.productId))];
  console.log("Products found by OEM-TEST-111:", ids);

  const related = await db
    .select({ from: s.productRelations.fromProductId, to: s.productRelations.toProductId, kind: s.productRelations.kind })
    .from(s.productRelations)
    .where(eq(s.productRelations.fromProductId, prods[0].id));
  console.log("Relations of TEST-001:", related);

  const compat = await db
    .select({ make: s.equipmentModels.make, model: s.equipmentModels.modelName })
    .from(s.productCompatibility)
    .innerJoin(s.equipmentModels, eq(s.productCompatibility.equipmentModelId, s.equipmentModels.id))
    .where(eq(s.productCompatibility.productId, prods[1].id));
  console.log("Compatibility of TEST-002:", compat);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => process.exit(0));
