import { type NextRequest } from "next/server";
import { sameOrigin, claimOnce } from "@/lib/agent/chat-guard";
import { readProposal } from "@/lib/agent/shop-tools";
import { agentSecret } from "@/lib/agent/token";
import { currentCustomer } from "@/lib/auth/session";
import { buildOrderDraft, createOrder } from "@/lib/shop/checkout";
import { SITE_URL } from "@/lib/site";

// The customer's own click on "Confirm order" in the chat. The assistant can only prepare a signed proposal;
// the order is created here, for the signed-in customer the proposal was made for, at current database prices.
export async function POST(req: NextRequest) {
  const secret = agentSecret();
  if (!secret) return Response.json({ ok: false, message: "disabled" }, { status: 404 });
  if (!sameOrigin(req)) return Response.json({ ok: false, message: "forbidden" }, { status: 403 });
  const customer = await currentCustomer();
  if (!customer) return Response.json({ ok: false, message: "not_signed_in" }, { status: 401 });
  let token = "";
  try {
    const body = await req.json();
    token = typeof body?.proposalToken === "string" ? body.proposalToken : "";
  } catch {}
  const proposal = readProposal(token, secret);
  if (!proposal || proposal.cid !== customer.id) return Response.json({ ok: false, message: "expired" }, { status: 400 });

  const input = { ...proposal.input, acceptTerms: "yes" };
  const draft = await buildOrderDraft(customer, input);
  if (!draft.ok) return Response.json({ ok: false, message: draft.message ?? "invalid", fields: draft.fields });
  if (draft.draft.totalPln !== proposal.totalPln) return Response.json({ ok: false, message: "price_changed", totalPln: draft.draft.totalPln });
  if (!claimOnce(token, proposal.exp)) return Response.json({ ok: false, message: "already_used" });

  const res = await createOrder(customer, input);
  if (!res.ok) return Response.json(res);
  return Response.json({ ok: true, number: res.number, url: `${SITE_URL}/${draft.draft.locale}/order/${res.number}` });
}
