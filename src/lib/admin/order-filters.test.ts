import assert from "node:assert/strict";
import { csvCell, orderFilterQuery, parseOrderFilters } from "./order-filters";

assert.deepEqual(parseOrderFilters({}), { status: undefined, q: undefined, from: undefined, to: undefined, page: 1 });
assert.deepEqual(parseOrderFilters({ status: "paid", q: "  Kowalski ", from: "2026-12-01", to: "2026-12-31", page: "3" }),
  { status: "paid", q: "Kowalski", from: "2026-12-01", to: "2026-12-31", page: 3 });
// invalid values are ignored
assert.deepEqual(parseOrderFilters({ status: "hacked", q: "   ", from: "01.12.2026", to: "2026-12-31'--", page: "-5" }),
  { status: undefined, q: undefined, from: undefined, to: undefined, page: 1 });
assert.equal(parseOrderFilters({ page: "abc" }).page, 1);
assert.equal(parseOrderFilters({ q: ["a", "b"] }).q, undefined);
assert.equal(parseOrderFilters({ q: "x".repeat(300) }).q?.length, 100);

assert.equal(orderFilterQuery({}), "");
assert.equal(orderFilterQuery({ status: "paid", q: "a b", page: 1 }), "?status=paid&q=a+b");
assert.equal(orderFilterQuery({ page: 2 }), "?page=2");

assert.equal(csvCell(null), "");
assert.equal(csvCell("Jan Kowalski"), "Jan Kowalski");
assert.equal(csvCell('ul. "Długa", 5'), '"ul. ""Długa"", 5"');
assert.equal(csvCell("=HYPERLINK(\"x\")"), '"\'=HYPERLINK(""x"")"');
assert.equal(csvCell("+48600100200"), "'+48600100200");
assert.equal(csvCell("@cmd"), "'@cmd");
assert.equal(csvCell(12.5), "12.5");

console.log("order filters: ok");
