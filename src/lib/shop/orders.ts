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

/** Totals in PLN strings, computed in grosz. */
export function orderTotals(lines: PricedLine[], method: DeliveryMethod) {
  const subtotal = lines.reduce((s, l) => s + plnToGrosz(l.unitPricePln) * l.quantity, 0);
  const delivery = plnToGrosz(DELIVERY_METHODS[method].pricePln);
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
