// Run with: npx tsx src/lib/shop/orders.test.ts
import assert from "node:assert/strict";
import { newOrderNumber, orderTotals } from "./orders";

assert.deepEqual(orderTotals([{ unitPricePln: "356.74", quantity: 2 }, { unitPricePln: "0.10", quantity: 3 }], "inpost_locker"), {
  subtotalPln: "713.78",
  deliveryPln: "15.99",
  totalPln: "729.77",
});
assert.equal(orderTotals([], "pickup").totalPln, "0.00");
assert.match(newOrderNumber(new Date("2026-12-10T12:00:00Z"), () => 0), /^NC-261210-222222$/);
console.log("order tests passed");
