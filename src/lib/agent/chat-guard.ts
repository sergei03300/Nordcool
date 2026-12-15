// Small in-process guards for the chat endpoints (one app instance on the server, so memory is enough).
import type { NextRequest } from "next/server";

/** Same-site check for browser POSTs: Origin (or Referer) must match the Host the request came to. */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin") ?? req.headers.get("referer");
  if (!origin) return false;
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const hits = new Map<string, number[]>();
/** Sliding-window limiter: true when the key may go ahead. */
export function allow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 20000) for (const [k, v] of hits) if (!v.some((t) => t > now - windowMs)) hits.delete(k);
  return true;
}

const used = new Map<string, number>();
/** One-time use of a token until it expires (exp in seconds). False if it was used already. */
export function claimOnce(token: string, exp: number): boolean {
  const now = Date.now() / 1000;
  for (const [k, e] of used) if (e < now) used.delete(k);
  if (used.has(token)) return false;
  used.set(token, exp);
  return true;
}
