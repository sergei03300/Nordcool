import assert from "node:assert/strict";
import { safeNextPath } from "./account-paths";

assert.equal(safeNextPath("pl", "/pl/checkout"), "/pl/checkout");
assert.equal(safeNextPath("pl", "/pl"), "/pl");
assert.equal(safeNextPath("pl", "/ru/checkout"), null);
assert.equal(safeNextPath("pl", "https://evil.example/pl/"), null);
assert.equal(safeNextPath("pl", "//evil.example"), null);
assert.equal(safeNextPath("pl", "/pl/\\evil"), null);
assert.equal(safeNextPath("pl", "/plx"), null);
assert.equal(safeNextPath("pl", ""), null);
console.log("account path tests passed");
