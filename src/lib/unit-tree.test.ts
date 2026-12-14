// Run with: npx tsx src/lib/unit-tree.test.ts
import assert from "node:assert/strict";
import { LEGACY_NODE_SLUGS, UNIT_MAKES, UNIT_NODES, UNIT_TYPES, modelSlug, treeModelKeys } from "./unit-tree";

const types = new Set(UNIT_TYPES.map((t) => t.slug));
assert.equal(types.size, UNIT_TYPES.length, "unit type slugs are unique");
assert.deepEqual(UNIT_MAKES.map((m) => m.name), ["Thermo King", "Carrier Transicold"]);
for (const make of UNIT_MAKES) {
  const series = make.series.map((s) => s.slug);
  assert.equal(new Set(series).size, series.length, `${make.name}: series slugs are unique`);
  for (const s of make.series) {
    assert.ok(types.has(s.type), `${make.name} ${s.name}: known unit type`);
    const slugs = s.models.map(modelSlug);
    assert.equal(new Set(slugs).size, slugs.length, `${make.name} ${s.name}: model slugs are unique`);
  }
}
const nodes = new Set(UNIT_NODES.map((n) => n.slug));
assert.equal(nodes.size, UNIT_NODES.length, "node slugs are unique");
for (const n of UNIT_NODES) if (n.parent) assert.ok(nodes.has(n.parent) && !UNIT_NODES.find((x) => x.slug === n.parent)!.parent, `${n.slug}: parent is a top node`);
for (const target of Object.values(LEGACY_NODE_SLUGS)) assert.ok(nodes.has(target));

assert.equal(modelSlug("SLXi-300"), "slxi-300");
assert.equal(modelSlug("Vector HE 19"), "vector-he-19");
assert.equal(modelSlug("T-1000 Spectrum"), "t-1000-spectrum");
assert.ok(treeModelKeys().has("Carrier Transicold|Vector 1950"));

console.log("unit tree tests passed");
