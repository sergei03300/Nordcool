import assert from "node:assert/strict";
import { DUMMY_HASH, hashPassword, passwordProblem, temporaryPassword, verifyPassword } from "./password";

async function main() {
  const h = await hashPassword("Zażółć gęślą 123");
  assert.match(h, /^scrypt:16384:8:1:/);
  assert.ok(await verifyPassword("Zażółć gęślą 123", h));
  assert.ok(!(await verifyPassword("Zażółć gęślą 124", h)));
  assert.notEqual(h, await hashPassword("Zażółć gęślą 123")); // random salt
  assert.ok(!(await verifyPassword("x", "garbage")));
  assert.ok(!(await verifyPassword("anything", DUMMY_HASH)));
  assert.equal(passwordProblem("short"), "too_short");
  assert.equal(passwordProblem("long enough"), null);
  assert.equal(passwordProblem("x".repeat(201)), "too_long");
  const t = temporaryPassword();
  assert.equal(t.length, 12);
  assert.match(t, /^[a-zA-Z2-9]+$/);
  console.log("password tests passed");
}

main();
