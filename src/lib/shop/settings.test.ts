import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, normalizeSettings } from "./settings-shape";

assert.deepEqual(normalizeSettings(null), DEFAULT_SETTINGS);
assert.deepEqual(normalizeSettings("junk"), DEFAULT_SETTINGS);
const s = normalizeSettings({
  delivery: { methods: { inpost_locker: { enabled: true, pricePln: "12.5" }, inpost_courier: { enabled: false, pricePln: "abc" } }, freeFromPln: "300" },
  paymentDays: 14, pickupHours: "pon.–pt. 9–17", shippingDays: "1–2",
});
assert.equal(s.delivery.methods.inpost_locker.pricePln, "12.50");
assert.equal(s.delivery.methods.inpost_courier.enabled, false);
assert.equal(s.delivery.methods.inpost_courier.pricePln, "19.99", "bad price keeps the default");
assert.equal(s.delivery.methods.pickup.enabled, true, "missing method keeps the default");
assert.equal(s.delivery.freeFromPln, "300.00");
assert.equal(s.paymentDays, 14);
assert.equal(normalizeSettings({ paymentDays: 0 }).paymentDays, DEFAULT_SETTINGS.paymentDays);
assert.equal(normalizeSettings({ delivery: { freeFromPln: "-5" } }).delivery.freeFromPln, null);
// at least one delivery method stays on
const none = normalizeSettings({ delivery: { methods: { inpost_locker: { enabled: false, pricePln: "1" }, inpost_courier: { enabled: false, pricePln: "1" }, pickup: { enabled: false, pricePln: "0" } } } });
assert.equal(none.delivery.methods.inpost_locker.enabled, true);
console.log("settings tests passed");
