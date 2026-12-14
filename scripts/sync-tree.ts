// Creates the default catalog tree (makes, unit types, series, models, assembly nodes) where it is missing.
// Safe to run on every start: entries edited in the admin stay. Run: npm run catalog:tree
import "dotenv/config";
import { db } from "../src/db";
import { syncUnitTree } from "../src/lib/unit-tree-sync";

syncUnitTree(db)
  .then(() => console.log("catalog tree: ok"))
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => process.exit());
