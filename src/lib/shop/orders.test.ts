// Run with: npx tsx src/lib/shop/orders.test.ts
import assert from "node:assert/strict";
import { DEFAULT_DELIVERY_PRICING, newOrderNumber, orderTotals, type DeliveryPricing } from "./orders";

assert.deepEqual(orderTotals([{ unitPricePln: "356.74", quantity: 2 }, { unitPricePln: "0.10", quantity: 3 }], "inpost_locker"), {
  subtotalPln: "713.78",
  deliveryPln: "15.99",
  totalPln: "729.77",
});
assert.equal(orderTotals([], "pickup").totalPln, "0.00");
const custom: DeliveryPricing = { methods: { ...DEFAULT_DELIVERY_PRICING.methods, inpost_locker: { enabled: true, pricePln: "12.00" } }, freeFromPln: "500.00" };
assert.equal(orderTotals([{ unitPricePln: "100.00", quantity: 1 }], "inpost_locker", custom).deliveryPln, "12.00");
assert.equal(orderTotals([{ unitPricePln: "250.00", quantity: 2 }], "inpost_locker", custom).deliveryPln, "0.00", "free from 500 PLN");
assert.equal(orderTotals([{ unitPricePln: "499.99", quantity: 1 }], "inpost_courier", custom).deliveryPln, "19.99");
assert.match(newOrderNumber(new Date("2026-12-10T12:00:00Z"), () => 0), /^NC-261210-222222$/);
console.log("order tests passed");
