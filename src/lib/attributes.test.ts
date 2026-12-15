import assert from "node:assert/strict";
import { displayValue, formatSpecs, normalizeAttrValue, parseSpecs, sortValues, specFiltersFromParams } from "./attributes";

assert.deepEqual(normalizeAttrValue("number", "12,50"), { value: "12.5", valueNum: "12.5" });
assert.deepEqual(normalizeAttrValue("number", " 24 "), { value: "24", valueNum: "24" });
assert.deepEqual(normalizeAttrValue("number", "1 200"), { value: "1200", valueNum: "1200" });
assert.ok("error" in normalizeAttrValue("number", "12V"));
assert.ok("error" in normalizeAttrValue("text", "   "));
assert.deepEqual(normalizeAttrValue("text", "  R404A  /  R452A "), { value: "R404A / R452A", valueNum: null });

assert.deepEqual(parseSpecs("voltage=12; refrigerant=R404A;"), { pairs: [["voltage", "12"], ["refrigerant", "R404A"]], errors: [] });
assert.deepEqual(parseSpecs("Voltage=12").pairs, [["voltage", "12"]]);
assert.equal(parseSpecs("voltage=12;voltage=24").errors.length, 1);
assert.equal(parseSpecs("bad code=1").errors.length, 1);
assert.equal(parseSpecs("voltage=").errors.length, 1);
assert.equal(formatSpecs([["voltage", "12"], ["thread", "M8;x"]]), "voltage=12;thread=M8,x");
assert.deepEqual(parseSpecs(formatSpecs([["voltage", "12"], ["refrigerant", "R404A"]])).pairs, [["voltage", "12"], ["refrigerant", "R404A"]]);

assert.equal(displayValue("12.5", "V", "pl"), "12,5 V");
assert.equal(displayValue("1200", "mm", "ru").replace(/\s/g, " "), "1 200 mm");
assert.equal(displayValue("R404A", null, "ru"), "R404A");

assert.deepEqual(sortValues("number", ["24", "12", "5.5"]), ["5.5", "12", "24"]);
assert.deepEqual(sortValues("text", ["b", "A", "a"]).map((x) => x.toLowerCase()), ["a", "a", "b"]);

assert.deepEqual(specFiltersFromParams({ spec_voltage: ["12", "24", "12"], q: "x", "spec_BAD!": "1", spec_thread: "M8" }), { voltage: ["12", "24"], thread: ["M8"] });

console.log("attribute tests passed");

import { appendSpecParams, toggleSpec } from "./attributes";
assert.deepEqual(toggleSpec({ voltage: ["12"] }, "voltage", "24"), { voltage: ["12", "24"] });
assert.deepEqual(toggleSpec({ voltage: ["12"] }, "voltage", "12"), {});
assert.deepEqual(toggleSpec({}, "thread", "M8"), { thread: ["M8"] });
assert.equal(appendSpecParams(new URLSearchParams("model=3"), { voltage: ["12", "24"] }).toString(), "model=3&spec_voltage=12&spec_voltage=24");
console.log("spec toggle tests passed");
