// Run with: npx tsx src/lib/pricing.test.ts
import assert from "node:assert/strict";
import { quotePrice, plnToGrosz, groszToPln } from "./pricing";

assert.equal(plnToGrosz("299.00"), 29900);
assert.equal(plnToGrosz("299,5"), 29950);
assert.equal(groszToPln(29003), "290.03");

// Competitor net 299.00 -> our net 290.03 -> gross 356.74 (23% VAT)
assert.deepEqual(quotePrice("299.00"), {
  competitorNetPln: "299.00",
  ourNetPln: "290.03",
  ourGrossPln: "356.74",
});

// Competitor net 599.00 -> our net 581.03 -> gross 714.67
assert.deepEqual(quotePrice("599.00"), {
  competitorNetPln: "599.00",
  ourNetPln: "581.03",
  ourGrossPln: "714.67",
});

assert.throws(() => plnToGrosz("abc"));
console.log("pricing tests passed");
