// Run with: npx tsx src/lib/pricing.test.ts
import assert from "node:assert/strict";
import { quotePrice, plnToGrosz, groszToPln, costFloorGrosz } from "./pricing";

assert.equal(plnToGrosz("299.00"), 29900);
assert.equal(plnToGrosz("299,5"), 29950);
assert.equal(groszToPln(29003), "290.03");

// Competitor net 299.00 -> our net 290.03 -> gross 356.74 (23% VAT)
assert.deepEqual(quotePrice("299.00"), {
  competitorNetPln: "299.00",
  ourNetPln: "290.03",
  ourGrossPln: "356.74",
  rule: "competitor-3%",
});

// Competitor net 599.00 -> our net 581.03 -> gross 714.67
assert.deepEqual(quotePrice("599.00"), {
  competitorNetPln: "599.00",
  ourNetPln: "581.03",
  ourGrossPln: "714.67",
  rule: "competitor-3%",
});

// Cost below our -3% price: the rule applies as usual.
assert.equal(quotePrice("299.00", 23, "89.15").ourNetPln, "290.03");
// Exactly at cost: still the -3% price.
assert.equal(quotePrice("100.00", 23, "97.00").rule, "competitor-3%");

// NC-0004: competitor 24.00, -3% = 23.28, landed cost 46.27 -> cost + 20% = 55.524 -> 55.53.
assert.deepEqual(quotePrice("24.00", 23, "46.27"), {
  competitorNetPln: "24.00",
  ourNetPln: "55.53",
  ourGrossPln: "68.30",
  rule: "cost-floor",
});
// Cost one grosz above our -3% price: cost + 20%.
assert.equal(quotePrice("100.00", 23, "97.01").ourNetPln, "116.42");
// Margin under 20% but not below cost: the -3% price stays.
assert.equal(quotePrice("100.00", 23, "90.00").ourNetPln, "97.00");

assert.equal(costFloorGrosz(4627, 10), 5090); // 46.27 + 10% = 50.897 -> rounded up
assert.throws(() => plnToGrosz("abc"));
console.log("pricing tests passed");
