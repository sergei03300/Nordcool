// Run with: npx tsx src/lib/catalog.test.ts
import assert from "node:assert/strict";
import { CATALOG_COLUMNS, parseCsv, slugify, validateCatalog } from "./catalog";

const header = [...CATALOG_COLUMNS];
const base = Object.fromEntries(header.map((h) => [h, ""])) as Record<string, string>;
const row = (o: Record<string, string>) => ({ ...base, sku: "A-1", status: "draft", name_ru: "Тест", competitor_net_pln: "100.00", oem_numbers: "1-2", ...o });

// CSV parser: quotes, doubled quotes, commas inside quotes, CRLF, BOM, empty lines.
const csv = parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n\r\n1,2\n');
assert.deepEqual(csv.header, ["a", "b"]);
assert.deepEqual(csv.rows, [{ a: "x, y", b: 'say "hi"' }, { a: "1", b: "2" }]);

// A clean row has no errors.
assert.equal(validateCatalog(header, [row({})]).errors, 0);

// Errors.
const codes = (rows: Record<string, string>[], cost?: Map<string, number>) =>
  validateCatalog(header, rows, cost).issues.filter((i) => i.severity === "error").map((i) => i.code);
assert.deepEqual(codes([row({}), row({})]), ["duplicate_sku", "duplicate_sku"]);
assert.deepEqual(codes([row({ competitor_net_pln: "abc" })]), ["bad_price"]);
assert.deepEqual(codes([row({ competitor_net_pln: "" })]), ["bad_price"]);
// category_slug is from the old category catalog: accepted and ignored.
assert.deepEqual(codes([row({ category_slug: "nope" })]), []);
assert.deepEqual(codes([row({ status: "live" })]), ["bad_status"]);
assert.deepEqual(codes([row({ stock_qty: "2.5" })]), ["bad_number"]);
assert.deepEqual(codes([row({ equipment_models: "Thermo King" })]), ["bad_model"]);
assert.deepEqual(codes([row({ analog_skus: "B-9" })]), ["bad_relation"]);
assert.deepEqual(codes([row({ analog_skus: "A-1" })]), ["self_relation"]);
assert.deepEqual(codes([row({ image_urls: "img.jpg" })]), ["bad_url"]);
assert.deepEqual(codes([row({ name_ru: "" })]), ["no_name"]);
assert.ok(validateCatalog(["sku"], []).issues.some((i) => i.code === "missing_column"));

// Warnings.
const warns = (r: Record<string, string>[], cost?: Map<string, number>) =>
  validateCatalog(header, r, cost).issues.filter((i) => i.severity === "warning").map((i) => i.code);
assert.ok(warns([row({ oem_numbers: "" })]).includes("no_oem"));
assert.ok(warns([row({}), row({ sku: "A-2", oem_numbers: "1 2" })]).includes("duplicate_oem"));
// Our net for 100.00 is 97.00; cost 98 raises the price to cost, 96 does not.
assert.ok(warns([row({})], new Map([["A-1", 98]])).includes("cost_floor"));
assert.ok(!warns([row({})], new Map([["A-1", 96]])).includes("cost_floor"));
// The catalog column wins over data/prices.csv.
assert.ok(warns([row({ landed_cost_pln: "98.00" })], new Map([["A-1", 10]])).includes("cost_floor"));
assert.ok(warns([row({})]).includes("no_cost"));
assert.deepEqual(codes([row({ landed_cost_pln: "x" })]), ["bad_cost"]);
assert.deepEqual(codes([row({ assembly_slug: "engine" })]), []);
assert.deepEqual(codes([row({ assembly_slug: "wings" })]), ["bad_assembly"]);
// Old node slugs still import (they were renamed in the brand tree).
assert.deepEqual(codes([row({ assembly_slug: "drive" })]), []);
// Models: from the default tree or placed in the tree in the database; anything else is a warning.
assert.ok(!warns([row({ equipment_models: "Thermo King|SLXi-300;Carrier Transicold|Vector 1950" })]).includes("model_not_in_tree"));
assert.ok(warns([row({ equipment_models: "Thermo King|SLXi 200/300" })]).includes("model_not_in_tree"));
assert.ok(!validateCatalog(header, [row({ equipment_models: "Thermo King|X-1" })], undefined, { treeModels: new Set(["Thermo King|X-1"]) })
  .issues.some((i) => i.code === "model_not_in_tree"));
assert.ok(warns([row({ status: "active" })]).includes("active_incomplete"));

assert.equal(slugify("Zawór rozprężny Ł-12"), "zawor-rozprezny-l-12");
assert.equal(slugify("Баки и ресиверы"), "баки-и-ресиверы");

console.log("catalog tests passed");
