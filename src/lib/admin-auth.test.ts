// Run with: npx tsx src/lib/admin-auth.test.ts
import assert from "node:assert/strict";
import { checkAdminAuth } from "./admin-auth";

const env = { ADMIN_USER: "owner", ADMIN_PASSWORD: "s3cret:x" };
const basic = (u: string, p: string) => "Basic " + btoa(`${u}:${p}`);

assert.equal(checkAdminAuth(basic("owner", "s3cret:x"), env), "ok");
assert.equal(checkAdminAuth(basic("owner", "wrong"), env), "unauthorized");
assert.equal(checkAdminAuth(basic("admin", "s3cret:x"), env), "unauthorized");
assert.equal(checkAdminAuth(basic("owner", "s3cret"), env), "unauthorized");
assert.equal(checkAdminAuth(null, env), "unauthorized");
assert.equal(checkAdminAuth("Bearer abc", env), "unauthorized");
assert.equal(checkAdminAuth("Basic !!!", env), "unauthorized");
assert.equal(checkAdminAuth(basic("admin", "x"), {}), "not_configured");
assert.equal(checkAdminAuth(basic("admin", "pw"), { ADMIN_PASSWORD: "pw" }), "ok");

console.log("admin auth tests passed");
