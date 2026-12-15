import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { type NextRequest } from "next/server";
import { isShopLocale } from "@/i18n/config";
import { allow, sameOrigin } from "@/lib/agent/chat-guard";
import { agentSecret, signAgentToken } from "@/lib/agent/token";
import { currentCustomer } from "@/lib/auth/session";

// Chat widget -> assistant service. The browser never talks to the assistant directly: this route decides who
// the visitor is (signed-in customer or anonymous guest cookie) and signs that into a short-lived token.
const GUEST_COOKIE = "nc_chat";
const agentUrl = () => (process.env.AGENT_URL ?? "").replace(/\/$/, "");
const enabled = () => !!agentUrl() && !!agentSecret();

// Per visitor and per shop, to keep model costs bounded. Override with env if needed.
const PER_VISITOR = Number(process.env.AGENT_MSGS_PER_VISITOR_HOUR) || 40;
const PER_SHOP_DAY = Number(process.env.AGENT_MSGS_PER_DAY) || 3000;

export async function GET() {
  return Response.json({ enabled: enabled() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  if (!enabled()) return Response.json({ error: "disabled" }, { status: 404 });
  if (!sameOrigin(req)) return Response.json({ error: "forbidden" }, { status: 403 });
  let body: { message?: unknown; threadId?: unknown; locale?: unknown; cart?: unknown; page?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
  if (!message) return Response.json({ error: "empty" }, { status: 400 });
  const locale = typeof body.locale === "string" && isShopLocale(body.locale) && (body.locale === "pl" || body.locale === "ru") ? body.locale : "pl";
  const clientThread = typeof body.threadId === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(body.threadId) ? body.threadId : randomBytes(12).toString("base64url");
  const cart = Array.isArray(body.cart)
    ? body.cart.slice(0, 50).map((l: { id?: unknown; qty?: unknown }) => ({ id: Number(l?.id), qty: Number(l?.qty) })).filter((l) => Number.isInteger(l.id) && Number.isInteger(l.qty) && l.qty > 0)
    : [];
  const page = typeof body.page === "string" ? body.page.slice(0, 300) : "";

  const customer = await currentCustomer();
  const jar = await cookies();
  let guest = jar.get(GUEST_COOKIE)?.value;
  if (!customer && (!guest || !/^[A-Za-z0-9_-]{16,64}$/.test(guest))) {
    guest = randomBytes(18).toString("base64url");
    jar.set(GUEST_COOKIE, guest, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 90 * 24 * 3600 });
  }
  const sub = customer ? `customer:${customer.id}` : `guest:${guest}`;
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (!allow(`v:${sub}`, PER_VISITOR, 3600_000) || (ip && !allow(`ip:${ip}`, PER_VISITOR * 2, 3600_000))) {
    return Response.json({ error: "rate_limited" }, { status: 429 });
  }
  if (!allow("shop", PER_SHOP_DAY, 24 * 3600_000)) return Response.json({ error: "busy" }, { status: 503 });

  const token = signAgentToken({ sub, cid: customer?.id ?? null, loc: locale, aud: "agent" }, agentSecret()!);
  try {
    const res = await fetch(`${agentUrl()}/shop/chat`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      // The thread id is tied to the visitor, so nobody can continue someone else's conversation.
      body: JSON.stringify({ message, threadId: `${sub}:${clientThread}`, cart, page, signedIn: !!customer, customerName: customer?.fullName ?? null }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) {
      console.error("assistant error", res.status, (await res.text()).slice(0, 500));
      return Response.json({ error: "assistant_error" }, { status: 502 });
    }
    const out = (await res.json()) as { text?: string; proposal?: unknown };
    return Response.json({ threadId: clientThread, text: out.text ?? "", proposal: out.proposal ?? null, signedIn: !!customer }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("assistant unreachable", e);
    return Response.json({ error: "assistant_unreachable" }, { status: 502 });
  }
}
