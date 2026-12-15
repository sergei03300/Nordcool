// Order creation shared by the checkout form and the chat assistant. No cookies are read here:
// callers pass the signed-in customer (or null for a guest).
import { eq, sql } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import * as s from "@/db/schema";
import { isShopLocale, type ShopLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import type { Customer } from "@/lib/auth/session";
import { deliverPending, enqueueMail, staffAddress } from "@/lib/mail/outbox";
import { newOrderStaffMail, orderConfirmationMail } from "@/lib/mail/templates";
import { SITE_URL } from "@/lib/site";
import { getCartProducts } from "./catalog";
import { orderPayment } from "./payment-info";
import { getShopSettings } from "./settings";
import { takeStock } from "./stock";
import { isPaymentMethod, paymentAllowed, type PaymentMethod } from "./payments";
import { DELIVERY_METHODS, EMAIL_RE, isDeliveryMethod, newOrderNumber, orderTotals, POSTCODE_PL_RE, type DeliveryMethod } from "./orders";

export interface CheckoutInput {
  locale: string;
  lines: { id: number; qty: number }[];
  fullName: string;
  email: string;
  phone: string;
  companyName: string;
  nip: string;
  deliveryMethod: string;
  paymentMethod?: string;
  lockerId: string;
  street: string;
  postcode: string;
  city: string;
  acceptTerms?: string;
  saveToProfile?: string;
}

export type CheckoutResult = { ok: true; number: string } | { ok: false; fields: string[]; message?: string };

export interface OrderDraft {
  locale: ShopLocale;
  items: { productId: number; sku: string; name: string; unitPricePln: string; quantity: number }[];
  /** Lines that were asked for but are unknown or no longer sold. */
  missing: number[];
  fullName: string;
  email: string;
  phone: string;
  companyName: string | null;
  nip: string | null;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  address: Record<string, string> | null;
  subtotalPln: string;
  deliveryPln: string;
  totalPln: string;
}

export type DraftResult = { ok: true; draft: OrderDraft } | { ok: false; fields: string[]; message?: string };

// Brake against scripted orders (they would also reserve stock): per e-mail and for the whole shop, per hour.
const ORDERS_PER_EMAIL_HOUR = 5;
const ORDERS_PER_HOUR_TOTAL = 200;
async function tooManyOrders(email: string) {
  const [r] = (await db.execute(sql`select
      count(*) filter (where lower(email) = ${email})::int as mine, count(*)::int as total
    from orders where created_at > now() - interval '1 hour'`)).rows as { mine: number; total: number }[];
  return r.mine >= ORDERS_PER_EMAIL_HOUR || r.total >= ORDERS_PER_HOUR_TOTAL;
}

/** Validates the input and prices it from the database (never from the browser or the assistant). Writes nothing. */
export async function buildOrderDraft(customer: Customer | null, input: CheckoutInput): Promise<DraftResult> {
  const locale: ShopLocale = isShopLocale(input.locale) ? input.locale : "pl";
  // A signed-in customer always orders with the account e-mail.
  if (customer) input = { ...input, email: customer.email };
  const v = (k: keyof CheckoutInput) => String(input[k] ?? "").trim().slice(0, 200);
  const fields: string[] = [];
  if (input.acceptTerms !== "yes") fields.push("acceptTerms");
  if (!v("fullName")) fields.push("fullName");
  if (!EMAIL_RE.test(v("email"))) fields.push("email");
  if (v("phone").replace(/\D/g, "").length < 9) fields.push("phone");
  const settings = await getShopSettings();
  const method = v("deliveryMethod");
  if (!isDeliveryMethod(method) || !settings.delivery.methods[method].enabled) fields.push("deliveryMethod");
  else {
    const m = DELIVERY_METHODS[method];
    if (m.needsLocker && !/^[A-Z0-9]{4,12}$/i.test(v("lockerId"))) fields.push("lockerId");
    if (m.needsAddress) {
      if (!v("street")) fields.push("street");
      if (!POSTCODE_PL_RE.test(v("postcode"))) fields.push("postcode");
      if (!v("city")) fields.push("city");
    }
  }
  const payment = v("paymentMethod") || "bank_transfer";
  if (!isPaymentMethod(payment) || (isDeliveryMethod(method) && !paymentAllowed(payment, method))) fields.push("paymentMethod");
  const nip = v("nip").replace(/[\s-]/g, "");
  if (nip && !/^\d{10}$/.test(nip)) fields.push("nip");

  const qty = new Map<number, number>();
  for (const l of Array.isArray(input.lines) ? input.lines : []) {
    const id = Number(l?.id), q = Number(l?.qty);
    if (Number.isInteger(id) && Number.isInteger(q) && q > 0) qty.set(id, Math.min(999, (qty.get(id) ?? 0) + q));
  }
  const products = await getCartProducts(locale, [...qty.keys()]);
  if (!products.length) return { ok: false, fields, message: "empty_cart" };
  if (fields.length || !isDeliveryMethod(method) || !isPaymentMethod(payment)) return { ok: false, fields };

  const items = products.map((p) => ({ productId: p.id, sku: p.sku, name: p.name, unitPricePln: p.priceGrossPln, quantity: qty.get(p.id)! }));
  const totals = orderTotals(items, method, settings.delivery);
  const address: Record<string, string> | null = DELIVERY_METHODS[method].needsLocker
    ? { lockerId: v("lockerId").toUpperCase() }
    : DELIVERY_METHODS[method].needsAddress
      ? { street: v("street"), postcode: v("postcode"), city: v("city"), country: "PL" }
      : null;
  return {
    ok: true,
    draft: {
      locale, items,
      missing: [...qty.keys()].filter((id) => !products.some((p) => p.id === id)),
      fullName: v("fullName"), email: v("email"), phone: v("phone"),
      companyName: v("companyName") || null, nip: nip || null,
      deliveryMethod: method, paymentMethod: payment, address,
      ...totals,
    },
  };
}

/** Creates an order with prices read from the database. Payment is not connected yet. */
export async function createOrder(customer: Customer | null, input: CheckoutInput): Promise<CheckoutResult> {
  const built = await buildOrderDraft(customer, input);
  if (!built.ok) return built;
  const d = built.draft;
  if (await tooManyOrders(d.email.toLowerCase())) return { ok: false, fields: [], message: "too_many" };
  const settings = await getShopSettings();
  const number = newOrderNumber();

  await db.transaction(async (tx) => {
    const [order] = await tx.insert(s.orders).values({
      number,
      locale: d.locale,
      email: d.email,
      phone: d.phone,
      fullName: d.fullName,
      companyName: d.companyName,
      nip: d.nip,
      customerId: customer?.id ?? null,
      deliveryMethod: d.deliveryMethod,
      deliveryAddress: d.address,
      deliveryCostPln: d.deliveryPln,
      subtotalPln: d.subtotalPln,
      totalPln: d.totalPln,
      paymentProvider: d.paymentMethod,
    }).returning({ id: s.orders.id });
    await tx.insert(s.orderItems).values(d.items.map((i) => ({ ...i, orderId: order.id })));
    await takeStock(tx, order.id);

    const mailData = {
      number, locale: d.locale, fullName: d.fullName, items: d.items,
      subtotalPln: d.subtotalPln, deliveryPln: d.deliveryPln, totalPln: d.totalPln,
      deliveryLabel: getDictionary(d.locale).checkout.deliveryMethods[d.deliveryMethod], deliveryAddress: d.address,
      orderUrl: `${SITE_URL}/${d.locale}/order/${number}`,
      payment: orderPayment(d.paymentMethod, settings.paymentDays),
    };
    await enqueueMail(tx, { kind: "order_confirmation", to: d.email, mail: orderConfirmationMail(mailData), orderId: order.id });
    const staff = staffAddress();
    if (staff) {
      await enqueueMail(tx, {
        kind: "order_new", to: staff, orderId: order.id,
        mail: newOrderStaffMail({ ...mailData, email: d.email, phone: d.phone, companyName: d.companyName, nip: d.nip, adminUrl: `${SITE_URL}/admin/orders/${order.id}` }),
      });
    }
    if (customer && input.saveToProfile === "yes") {
      await tx.update(s.customers).set({
        fullName: d.fullName, phone: d.phone, companyName: d.companyName, nip: d.nip,
        address: { ...customer.address, ...(d.address ?? {}) },
      }).where(eq(s.customers.id, customer.id));
    }
  });
  after(() => deliverPending().catch((e) => console.error("mail delivery failed", e)));
  return { ok: true, number };
}
