// Order rules shared by checkout and admin. Delivery prices are PLACEHOLDERS (gross PLN) until the owner sets them.
import { groszToPln, plnToGrosz } from "@/lib/pricing";

export const DELIVERY_METHODS = {
  inpost_locker: { pricePln: "15.99", needsLocker: true, needsAddress: false },
  inpost_courier: { pricePln: "19.99", needsLocker: false, needsAddress: true },
  pickup: { pricePln: "0.00", needsLocker: false, needsAddress: false },
} as const;
export type DeliveryMethod = keyof typeof DELIVERY_METHODS;
export const isDeliveryMethod = (v: string): v is DeliveryMethod => v in DELIVERY_METHODS;

export interface PricedLine { unitPricePln: string; quantity: number }

/** Delivery prices as set in the admin (Настройки). Defaults = the placeholders above. */
export interface DeliveryPricing {
  methods: Record<DeliveryMethod, { enabled: boolean; pricePln: string }>;
  /** Free delivery (except pickup, which is free anyway) from this order value, gross PLN. null = never. */
  freeFromPln: string | null;
}

export const DEFAULT_DELIVERY_PRICING: DeliveryPricing = {
  methods: Object.fromEntries(Object.entries(DELIVERY_METHODS).map(([k, v]) => [k, { enabled: true, pricePln: v.pricePln }])) as DeliveryPricing["methods"],
  freeFromPln: null,
};

/** Delivery price for an order with this subtotal (grosz). */
export function deliveryPriceGrosz(method: DeliveryMethod, subtotalGrosz: number, pricing: DeliveryPricing = DEFAULT_DELIVERY_PRICING): number {
  if (pricing.freeFromPln !== null && subtotalGrosz >= plnToGrosz(pricing.freeFromPln)) return 0;
  return plnToGrosz(pricing.methods[method].pricePln);
}

/** Totals in PLN strings, computed in grosz. */
export function orderTotals(lines: PricedLine[], method: DeliveryMethod, pricing: DeliveryPricing = DEFAULT_DELIVERY_PRICING) {
  const subtotal = lines.reduce((s, l) => s + plnToGrosz(l.unitPricePln) * l.quantity, 0);
  const delivery = deliveryPriceGrosz(method, subtotal, pricing);
  return { subtotalPln: groszToPln(subtotal), deliveryPln: groszToPln(delivery), totalPln: groszToPln(subtotal + delivery) };
}

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
/** Order number like NC-261210-7K3QX9: date plus 6 random characters (hard to guess, used in the order link). */
export function newOrderNumber(now = new Date(), rand: () => number = Math.random): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, "");
  let s = "";
  for (let i = 0; i < 6; i++) s += ALPHABET[Math.floor(rand() * ALPHABET.length)];
  return `NC-${d}-${s}`;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const POSTCODE_PL_RE = /^\d{2}-\d{3}$/;
