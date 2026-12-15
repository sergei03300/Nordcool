import assert from "node:assert/strict";
import { formatIban, paymentAllowed, paymentMethodsFor, validIban } from "./payments";

assert.equal(paymentAllowed("bank_transfer", "inpost_locker"), true);
assert.equal(paymentAllowed("pay_on_pickup", "inpost_locker"), false);
assert.equal(paymentAllowed("pay_on_pickup", "pickup"), true);
assert.deepEqual(paymentMethodsFor("inpost_courier"), ["bank_transfer"]);
assert.deepEqual(paymentMethodsFor("pickup"), ["bank_transfer", "pay_on_pickup"]);

// Example IBAN from the Polish banking association documentation
assert.equal(validIban("PL61 1090 1014 0000 0712 1981 2874"), true);
assert.equal(validIban("61109010140000071219812874"), true);
assert.equal(validIban("PL61 1090 1014 0000 0712 1981 2875"), false);
assert.equal(validIban("hello"), false);
assert.equal(formatIban("61109010140000071219812874"), "PL61 1090 1014 0000 0712 1981 2874");
assert.equal(formatIban(""), "");

console.log("payment tests passed");
