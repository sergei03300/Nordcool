// What the chat assistant can read and do in the shop. Called by /api/agent/<tool> with a verified token:
// the customer comes from the token (set by the shop), never from what the model sends.
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import type { ShopLocale } from "@/i18n/config";
import { INFO_PAGES } from "@/content/info";
import { normalizeNumber } from "@/lib/admin/products";
import { SITE_URL } from "@/lib/site";
import { getCartProducts, getProductBySlug, listProducts, searchProducts, type ProductCard } from "@/lib/shop/catalog";
import { buildOrderDraft, type CheckoutInput, type OrderDraft } from "@/lib/shop/checkout";
import { infoSections, plainText } from "@/lib/shop/info-text";
import { DELIVERY_METHODS, isDeliveryMethod } from "@/lib/shop/orders";
import { paymentMethodsFor, PAYMENT_METHODS } from "@/lib/shop/payments";
import { getShopSettings } from "@/lib/shop/settings";
import { listMakes, listSeries } from "@/lib/shop/tree";
import { proposalKey, signToken, verifyToken, type AgentClaims } from "./token";

type Args = Record<string, unknown>;
export class ToolError extends Error {}

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v: unknown, def: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : def;
};

const productUrl = (locale: ShopLocale, slug: string) => `${SITE_URL}/${locale}/p/${slug}`;
const card = (locale: ShopLocale, p: ProductCard) => ({
  sku: p.sku, name: p.name, priceGrossPln: p.priceGrossPln, inStock: p.stockQty > 0, stockQty: p.stockQty,
  oem: p.oem, url: productUrl(locale, p.slug),
});

async function productBySku(sku: string) {
  const norm = normalizeNumber(sku);
  if (!norm) return null;
  const [r] = (await db.execute(sql`select id, sku from products
    where status = 'active' and regexp_replace(upper(sku), '[\\s\\-./]', '', 'g') = ${norm} limit 1`)).rows as { id: number; sku: string }[];
  return r ?? null;
}

async function slugOf(locale: ShopLocale, id: number) {
  const [r] = (await db.execute(sql`select coalesce(
      (select slug from product_translations where product_id = ${id} and locale = ${locale}),
      (select slug from product_translations where product_id = ${id} and locale = 'ru')) as slug`)).rows as { slug: string | null }[];
  return r?.slug ?? null;
}

async function signedInCustomer(c: AgentClaims) {
  if (!c.cid) throw new ToolError("not_signed_in: the customer must sign in to the account first (link: " + `${SITE_URL}/${c.loc}/account/login)`);
  const [customer] = await db.select().from(s.customers).where(eq(s.customers.id, c.cid));
  if (!customer) throw new ToolError("not_signed_in");
  return customer;
}

const PROPOSAL_TTL_S = 30 * 60;
export interface OrderProposal {
  cid: number;
  input: Omit<CheckoutInput, "acceptTerms">;
  totalPln: string;
  exp: number;
}

/** Customer-facing summary of a draft, also shown on the confirmation card in the chat. */
function draftSummary(d: OrderDraft) {
  return {
    items: d.items.map((i) => ({ sku: i.sku, name: i.name, quantity: i.quantity, unitPricePln: i.unitPricePln })),
    deliveryMethod: d.deliveryMethod,
    paymentMethod: d.paymentMethod,
    address: d.address,
    fullName: d.fullName,
    phone: d.phone,
    companyName: d.companyName,
    nip: d.nip,
    subtotalPln: d.subtotalPln,
    deliveryPln: d.deliveryPln,
    totalPln: d.totalPln,
  };
}
export type ProposalSummary = ReturnType<typeof draftSummary>;

export function readProposal(token: string, secret: string): OrderProposal | null {
  return verifyToken<OrderProposal>(token, proposalKey(secret));
}

export async function runTool(tool: string, args: Args, c: AgentClaims, secret: string): Promise<unknown> {
  const locale: ShopLocale = c.loc;
  switch (tool) {
    case "search_products": {
      const q = str(args.query, 80);
      if (q.length < 2) throw new ToolError("query too short");
      const { exact, other } = await searchProducts(locale, q);
      const limit = int(args.limit, 8, 1, 20);
      return { exactNumberMatches: exact.slice(0, limit).map((p) => card(locale, p)), other: other.slice(0, limit).map((p) => card(locale, p)) };
    }

    case "get_product": {
      const sku = str(args.sku, 64);
      const found = await productBySku(sku);
      const slug = found ? await slugOf(locale, found.id) : null;
      const p = slug ? await getProductBySlug(locale, slug) : null;
      if (!p) return { found: false };
      const short = (list: ProductCard[]) => list.slice(0, 6).map((x) => card(locale, x));
      return {
        found: true,
        ...card(locale, p.product),
        shortDescription: p.product.shortDescription,
        description: p.product.description?.slice(0, 1500) ?? null,
        assembly: p.product.assemblyName,
        oemNumbers: p.oem, interchangeNumbers: p.interchange,
        fitsModels: p.models.slice(0, 30).map((m) => ({ make: m.make, series: m.seriesName, model: m.modelName, url: m.path ? `${SITE_URL}/${locale}${m.path}` : null })),
        analogs: short(p.analogs), accessories: short(p.accessories), kit: short(p.kit), replaces: short(p.replaces),
      };
    }

    case "list_models": {
      const makes = await listMakes();
      const out = [];
      for (const mk of makes) {
        const series = await listSeries(locale, mk.id);
        out.push({
          make: mk.name, url: `${SITE_URL}/${locale}/${mk.slug}`,
          series: series.map((se) => ({
            series: se.name, unitType: se.typeName, url: `${SITE_URL}/${locale}/${mk.slug}/${se.typeSlug}/${se.slug}`,
            models: se.models.map((m) => ({ modelId: m.id, model: m.name, parts: m.count, url: `${SITE_URL}/${locale}/${mk.slug}/${se.typeSlug}/${se.slug}/${m.slug}` })),
          })),
        });
      }
      return { makes: out };
    }

    case "parts_for_model": {
      const modelId = int(args.modelId, 0, 0, 1e9);
      if (!modelId) throw new ToolError("modelId required (from list_models)");
      const r = await listProducts(locale, { scope: { modelId }, page: int(args.page, 1, 1, 100) });
      return { total: r.total, page: r.page, pages: r.pages, items: r.items.map((p) => card(locale, p)) };
    }

    case "shop_info": {
      const st = await getShopSettings();
      const pages = Object.fromEntries(INFO_PAGES.map((page) => [page,
        infoSections(locale, page, st).map((sec) => ({ heading: sec.h, text: sec.p.map(plainText).join("\n") }))]));
      const delivery = Object.entries(DELIVERY_METHODS).filter(([k]) => st.delivery.methods[k as keyof typeof DELIVERY_METHODS].enabled)
        .map(([k, m]) => ({
          method: k, pricePln: st.delivery.methods[k as keyof typeof DELIVERY_METHODS].pricePln,
          needs: m.needsLocker ? "paczkomat id (lockerId)" : m.needsAddress ? "street, postcode NN-NNN, city" : "nothing (pickup)",
          paymentMethods: isDeliveryMethod(k) ? paymentMethodsFor(k) : [],
        }));
      return {
        deliveryMethods: delivery, freeDeliveryFromPln: st.delivery.freeFromPln, paymentMethods: Object.keys(PAYMENT_METHODS),
        transferPaymentDays: st.paymentDays, pickupHours: st.pickupHours || null, shippingDays: st.shippingDays || null,
        pages,
        links: {
          catalog: `${SITE_URL}/${locale}/catalog`, cart: `${SITE_URL}/${locale}/cart`, checkout: `${SITE_URL}/${locale}/checkout`,
          account: `${SITE_URL}/${locale}/account`, register: `${SITE_URL}/${locale}/account/register`, login: `${SITE_URL}/${locale}/account/login`,
          contact: `${SITE_URL}/${locale}/contact`, delivery: `${SITE_URL}/${locale}/info/delivery`, faq: `${SITE_URL}/${locale}/info/faq`,
          terms: `${SITE_URL}/${locale}/legal/terms`, returns: `${SITE_URL}/${locale}/legal/returns`,
        },
      };
    }

    case "cart_contents": {
      // The browser's cart (product ids), passed along by the shop with each chat message.
      const lines = Array.isArray(args.cart) ? (args.cart as { id?: unknown; qty?: unknown }[]).slice(0, 50) : [];
      const products = await getCartProducts(locale, lines.map((l) => Number(l?.id)));
      return { items: products.map((p) => ({ ...card(locale, p), quantity: int(lines.find((l) => Number(l?.id) === p.id)?.qty, 1, 1, 999) })) };
    }

    case "my_profile": {
      const cu = await signedInCustomer(c);
      return { fullName: cu.fullName, phone: cu.phone, companyName: cu.companyName, nip: cu.nip, savedAddress: cu.address };
    }

    case "my_orders": {
      const cu = await signedInCustomer(c);
      const orders = await db.select().from(s.orders).where(eq(s.orders.customerId, cu.id)).orderBy(desc(s.orders.createdAt)).limit(10);
      return { orders: orders.map((o) => ({
        number: o.number, status: o.status, createdAt: o.createdAt.toISOString().slice(0, 10), totalPln: o.totalPln,
        deliveryMethod: o.deliveryMethod, paymentMethod: o.paymentProvider, paid: !!o.paidAt, trackingNumber: o.trackingNumber,
        url: `${SITE_URL}/${o.locale}/order/${o.number}`,
      })) };
    }

    case "order_details": {
      const cu = await signedInCustomer(c);
      const number = str(args.number, 32).toUpperCase();
      const [o] = await db.select().from(s.orders).where(and(eq(s.orders.number, number), eq(s.orders.customerId, cu.id)));
      if (!o) return { found: false };
      const items = await db.select().from(s.orderItems).where(eq(s.orderItems.orderId, o.id));
      return {
        found: true, number: o.number, status: o.status, createdAt: o.createdAt.toISOString().slice(0, 10),
        items: items.map((i) => ({ sku: i.sku, name: i.name, quantity: i.quantity, unitPricePln: i.unitPricePln })),
        subtotalPln: o.subtotalPln, deliveryPln: o.deliveryCostPln, totalPln: o.totalPln, deliveryMethod: o.deliveryMethod,
        paymentMethod: o.paymentProvider, paid: !!o.paidAt, trackingNumber: o.trackingNumber, url: `${SITE_URL}/${o.locale}/order/${o.number}`,
      };
    }

    case "prepare_order": {
      const cu = await signedInCustomer(c);
      const wanted = Array.isArray(args.items) ? (args.items as { sku?: unknown; quantity?: unknown }[]).slice(0, 50) : [];
      const lines: { id: number; qty: number }[] = [];
      const unknown: string[] = [];
      for (const w of wanted) {
        const p = await productBySku(str(w?.sku, 64));
        if (p) lines.push({ id: p.id, qty: int(w?.quantity, 1, 1, 999) });
        else unknown.push(str(w?.sku, 64));
      }
      if (unknown.length) return { ok: false, problem: "unknown_sku", skus: unknown };
      const saved = cu.address ?? {};
      const pick = (k: string) => str(args[k]) || saved[k] || "";
      const input: Omit<CheckoutInput, "acceptTerms"> = {
        locale, lines,
        fullName: str(args.fullName) || cu.fullName,
        email: cu.email,
        phone: str(args.phone, 32) || cu.phone || "",
        companyName: str(args.companyName) || cu.companyName || "",
        nip: str(args.nip, 20) || cu.nip || "",
        deliveryMethod: str(args.deliveryMethod, 32),
        paymentMethod: str(args.paymentMethod, 32) || "bank_transfer",
        lockerId: pick("lockerId"), street: pick("street"), postcode: pick("postcode"), city: pick("city"),
      };
      // acceptTerms is given by the customer's own click on "Confirm" (the card links the terms).
      const built = await buildOrderDraft(cu, { ...input, acceptTerms: "yes" });
      if (!built.ok) return { ok: false, problem: built.message ?? "missing_or_invalid_fields", fields: built.fields };
      const proposal: OrderProposal = { cid: cu.id, input, totalPln: built.draft.totalPln, exp: Math.floor(Date.now() / 1000) + PROPOSAL_TTL_S };
      return { ok: true, summary: draftSummary(built.draft), proposalToken: signToken(proposal, proposalKey(secret)) };
    }

    default:
      throw new ToolError(`unknown tool ${tool}`);
  }
}
