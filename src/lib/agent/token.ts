// Short-lived HS256 tokens between the shop and the chat assistant (the Mastra service).
// Both sides share AGENT_SECRET. The shop signs "agent" tokens for each chat message; the assistant
// signs "shop" tokens when its tools call /api/agent/*. Order proposals are signed with a derived key
// and are only ever checked by the shop.
import { createHmac, timingSafeEqual } from "node:crypto";

export interface AgentClaims {
  /** Memory owner: "customer:<id>" or "guest:<random id>". */
  sub: string;
  /** Signed-in customer id, or null for a guest. */
  cid: number | null;
  loc: "pl" | "ru";
  aud: "agent" | "shop";
  exp: number;
}

const b64 = (v: Buffer | string) => Buffer.from(v).toString("base64url");

export function agentSecret(): string | null {
  const s = process.env.AGENT_SECRET ?? "";
  return s.length >= 32 ? s : null;
}

export function signToken(payload: object, secret: string): string {
  const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64(JSON.stringify(payload));
  const sig = createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}

/** Payload of a valid, unexpired token, or null. */
export function verifyToken<T extends { exp: number }>(token: string, secret: string): T | null {
  const parts = token.split(".");
  if (parts.length !== 3 || token.length > 8000) return null;
  const expected = createHmac("sha256", secret).update(`${parts[0]}.${parts[1]}`).digest();
  const got = Buffer.from(parts[2], "base64url");
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null;
  try {
    const head = JSON.parse(Buffer.from(parts[0], "base64url").toString());
    if (head.alg !== "HS256") return null;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString()) as T;
    if (typeof payload.exp !== "number" || payload.exp < Date.now() / 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

export function signAgentToken(claims: Omit<AgentClaims, "exp">, secret: string, ttlSeconds = 300): string {
  return signToken({ ...claims, exp: Math.floor(Date.now() / 1000) + ttlSeconds }, secret);
}

export function verifyAgentToken(token: string, secret: string, aud: AgentClaims["aud"]): AgentClaims | null {
  const c = verifyToken<AgentClaims>(token, secret);
  return c && c.aud === aud && typeof c.sub === "string" ? c : null;
}

/** Separate key for order proposals, so a chat token can never be passed off as a proposal or the other way round. */
export const proposalKey = (secret: string) => createHmac("sha256", secret).update("order-proposal-v1").digest("hex");
