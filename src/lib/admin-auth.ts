// Admin sign-in: password (ADMIN_USER / ADMIN_PASSWORD) plus an optional one-time code from an authenticator app
// (ADMIN_TOTP_SECRET, RFC 6238), then a signed session cookie. No Next.js imports: shared by the proxy, server code and tests.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

type Env = Record<string, string | undefined>;

export const ADMIN_COOKIE = "nc_admin";
export const ADMIN_SESSION_HOURS = 12;

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb) && a.length === b.length;
}

// ---------- TOTP (authenticator apps: Google Authenticator, Microsoft Authenticator, 1Password, ...) ----------

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error("invalid base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 0xff); bits -= 8; }
  }
  return Buffer.from(out);
}

export function base32Encode(buf: Buffer): string {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function newTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

/** 6-digit code for the 30-second step that contains `timeMs`. */
export function totp(secret: string, timeMs: number): string {
  const counter = Math.floor(timeMs / 1000 / 30);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", base32Decode(secret)).update(msg).digest();
  const off = h[h.length - 1] & 0xf;
  const n = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/** Accepts the current code and one step before/after (clock drift). */
export function verifyTotp(secret: string, code: string, timeMs: number): boolean {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return false;
  return [-1, 0, 1].some((d) => safeEqual(totp(secret, timeMs + d * 30_000), c));
}

export function totpUri(secret: string, label = "Nordcool admin"): string {
  return `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}&issuer=Nordcool&algorithm=SHA1&digits=6&period=30`;
}

// ---------- Credentials ----------

export type CredentialResult = "ok" | "bad" | "not_configured";

export function adminConfigured(env: Env = process.env): boolean {
  return Boolean(env.ADMIN_PASSWORD);
}

export function twoFactorEnabled(env: Env = process.env): boolean {
  return Boolean(env.ADMIN_TOTP_SECRET);
}

export function checkCredentials(user: string, password: string, code: string, env: Env = process.env, now = Date.now()): CredentialResult {
  if (!env.ADMIN_PASSWORD) return "not_configured";
  const okUser = safeEqual(user, env.ADMIN_USER || "admin");
  const okPass = safeEqual(password, env.ADMIN_PASSWORD);
  let okCode = true;
  if (env.ADMIN_TOTP_SECRET) {
    try { okCode = verifyTotp(env.ADMIN_TOTP_SECRET, code, now); } catch { okCode = false; }
  }
  return okUser && okPass && okCode ? "ok" : "bad";
}

// ---------- Session cookie: "<expiresMs>.<random>.<hmac>" ----------
// The key depends on the password and the 2FA secret, so changing either signs everyone out.

function sessionKey(env: Env): Buffer {
  return createHash("sha256")
    .update(`nordcool-admin|${env.ADMIN_USER || "admin"}|${env.ADMIN_PASSWORD ?? ""}|${env.ADMIN_TOTP_SECRET ?? ""}|${env.ADMIN_SESSION_SECRET ?? ""}`)
    .digest();
}

export function signSession(env: Env = process.env, now = Date.now()): string {
  const body = `${now + ADMIN_SESSION_HOURS * 3600_000}.${randomBytes(12).toString("base64url")}`;
  const sig = createHmac("sha256", sessionKey(env)).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySession(value: string | null | undefined, env: Env = process.env, now = Date.now()): boolean {
  if (!value || !env.ADMIN_PASSWORD || value.length > 200) return false;
  const i = value.lastIndexOf(".");
  if (i < 0) return false;
  const body = value.slice(0, i), sig = value.slice(i + 1);
  const expected = createHmac("sha256", sessionKey(env)).update(body).digest("base64url");
  if (!safeEqual(sig, expected)) return false;
  const exp = Number(body.split(".")[0]);
  return Number.isFinite(exp) && exp > now;
}

// ---------- Brute-force brake (per IP, in memory; one app instance) ----------

const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60_000;
const MAX_FAILS_TOTAL = 100; // many addresses at once = a distributed attack: pause all sign-ins for the window
const fails = new Map<string, { n: number; until: number }>();
let total = { n: 0, until: 0 };

export function loginBlocked(ip: string, now = Date.now()): boolean {
  const f = fails.get(ip);
  return Boolean(f && f.n >= MAX_FAILS && f.until > now) || (total.n >= MAX_FAILS_TOTAL && total.until > now);
}

export function recordLoginFailure(ip: string, now = Date.now()) {
  total = total.until > now ? { n: total.n + 1, until: total.until } : { n: 1, until: now + WINDOW_MS };
  const f = fails.get(ip);
  const fresh = !f || f.until <= now;
  fails.set(ip, { n: fresh ? 1 : f.n + 1, until: now + WINDOW_MS });
  if (fails.size > 10_000) for (const [k, v] of fails) if (v.until <= now) fails.delete(k);
}

export function clearLoginFailures(ip: string) {
  fails.delete(ip);
}
