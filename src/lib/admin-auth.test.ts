import assert from "node:assert/strict";
import {
  base32Decode, base32Encode, checkCredentials, clearLoginFailures, loginBlocked, newTotpSecret, recordLoginFailure, signSession, totp, verifySession, verifyTotp,
} from "./admin-auth";

// RFC 6238 test vector (SHA-1, secret "12345678901234567890"): T=59s -> 94287082 (8 digits) -> last 6 = 287082
const rfcSecret = base32Encode(Buffer.from("12345678901234567890"));
assert.equal(totp(rfcSecret, 59_000), "287082");
assert.equal(totp(rfcSecret, 1111111109_000), "081804");
assert.equal(base32Decode(rfcSecret).toString(), "12345678901234567890");
const s = newTotpSecret();
assert.equal(s.length, 32);
const now = 1_800_000_000_000;
assert.ok(verifyTotp(s, totp(s, now), now));
assert.ok(verifyTotp(s, totp(s, now - 30_000), now), "one step of clock drift is fine");
assert.ok(!verifyTotp(s, totp(s, now - 120_000), now), "old codes are refused");
assert.ok(!verifyTotp(s, "abc", now));

const env = { ADMIN_PASSWORD: "secret-pass" };
assert.equal(checkCredentials("admin", "secret-pass", "", env), "ok");
assert.equal(checkCredentials("admin", "wrong", "", env), "bad");
assert.equal(checkCredentials("root", "secret-pass", "", env), "bad");
assert.equal(checkCredentials("admin", "x", "", {}), "not_configured");
const env2 = { ADMIN_PASSWORD: "secret-pass", ADMIN_TOTP_SECRET: s };
assert.equal(checkCredentials("admin", "secret-pass", "", env2, now), "bad", "code required when 2FA is on");
assert.equal(checkCredentials("admin", "secret-pass", totp(s, now), env2, now), "ok");

const cookie = signSession(env, now);
assert.ok(verifySession(cookie, env, now + 1000));
assert.ok(!verifySession(cookie, env, now + 13 * 3600_000), "expires after 12 hours");
assert.ok(!verifySession(cookie, { ADMIN_PASSWORD: "changed" }, now + 1000), "password change signs out");
assert.ok(!verifySession(cookie.slice(0, -2) + "xx", env, now + 1000), "tampered signature");
assert.ok(!verifySession(`${now + 9e9}.abc.${cookie.split(".")[2]}`, env, now), "tampered expiry");
assert.ok(!verifySession(undefined, env, now));
assert.ok(!verifySession(cookie, {}, now), "admin disabled");

for (let i = 0; i < 5; i++) recordLoginFailure("1.2.3.4", now);
assert.ok(loginBlocked("1.2.3.4", now + 1000));
assert.ok(!loginBlocked("1.2.3.4", now + 16 * 60_000), "unblocks after 15 minutes");
assert.ok(!loginBlocked("5.6.7.8", now));
clearLoginFailures("1.2.3.4");
assert.ok(!loginBlocked("1.2.3.4", now + 1000));
console.log("admin auth tests passed");
