// Imports a catalog CSV into the database as an update by SKU (see src/lib/catalog-import.ts for the rules).
// Nothing is deleted: orders, admin edits and uploaded photos stay. Empty cells keep current values.
// Runs the validation first and stops if the file has errors.
// Run: npx tsx scripts/import-catalog.ts [path/to/catalog.csv] [--archive-missing]
//   --archive-missing  products that are not in the file get status "archived" (use with a full catalog file)
import "dotenv/config";
import { sql } from "drizzle-orm";
import { db } from "../src/db";
import { dbValidationContext, importCatalog } from "../src/lib/catalog-import";
import { loadLandedCost, runValidation } from "./validate-catalog";

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--")) ?? "data/catalog.csv";
  const { rows, result } = runValidation(file, await dbValidationContext());
  if (result.errors) {
    console.error(`Import stopped: ${result.errors} errors. See docs/CATALOG_VALIDATION.md.`);
    process.exit(1);
  }
  const stats = await importCatalog(rows, {
    costs: loadLandedCost(),
    archiveMissing: args.includes("--archive-missing"),
    competitorCheckedAt: new Date("2026-12-10T00:00:00Z"),
  });
  if (stats.errors.length) {
    console.error(`Import stopped: ${stats.errors.length} errors:\n` + stats.errors.slice(0, 30).join("\n"));
    process.exit(1);
  }
  const count = async (table: string) => (await db.execute(sql.raw(`SELECT count(*)::int AS n FROM ${table}`))).rows[0].n;
  console.log(`created: ${stats.created}, updated: ${stats.updated}, archived: ${stats.archived}`);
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
