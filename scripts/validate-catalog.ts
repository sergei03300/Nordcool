// Checks data/catalog.csv and writes the validation report.
// Run: npx tsx scripts/validate-catalog.ts [path/to/catalog.csv]
// Output: docs/CATALOG_VALIDATION.md (summary) and data/catalog-validation.csv (every issue).
// Exit code 1 when there are errors.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { issuesToCsv, parseCsv, renderReport, validateCatalog, type ValidationContext } from "../src/lib/catalog";

export function loadLandedCost(file = "data/prices.csv"): Map<string, number> | undefined {
  if (!existsSync(file)) return undefined;
  const { rows } = parseCsv(readFileSync(file, "utf-8"));
  const m = new Map<string, number>();
  for (const r of rows) {
    const v = Number(r.landed_cost_pln_per_unit);
    if (r.sku && Number.isFinite(v)) m.set(r.sku, v);
  }
  return m;
}

export function runValidation(file: string, ctx: ValidationContext = {}) {
  const { header, rows } = parseCsv(readFileSync(file, "utf-8"));
  const result = validateCatalog(header, rows, loadLandedCost(), ctx);
  const date = new Date().toISOString().slice(0, 10);
  writeFileSync("docs/CATALOG_VALIDATION.md", renderReport(result, file, date));
  writeFileSync("data/catalog-validation.csv", issuesToCsv(result.issues));
  console.log(`rows: ${result.rows}, errors: ${result.errors}, warnings: ${result.warnings}`);
  console.log("report: docs/CATALOG_VALIDATION.md, details: data/catalog-validation.csv");
  return { header, rows, result };
}

if (process.argv[1]?.endsWith("validate-catalog.ts")) {
  const { result } = runValidation(process.argv[2] ?? "data/catalog.csv");
  process.exit(result.errors ? 1 : 0);
}
