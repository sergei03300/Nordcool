// Payment methods. Bank transfer and payment at pickup work without any payment provider account.
// Przelewy24 (BLIK, cards, pay-by-link) will be added here when the owner connects it.
import type { DeliveryMethod } from "./orders";

export const PAYMENT_METHODS = {
  bank_transfer: { deliveries: null },
  pay_on_pickup: { deliveries: ["pickup"] as DeliveryMethod[] },
} as const;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;

/** Days the customer has to pay by transfer before the order may be cancelled. PLACEHOLDER until the owner decides. */
export const PAYMENT_DAYS = 7;

export const isPaymentMethod = (v: string): v is PaymentMethod => v in PAYMENT_METHODS;

export function paymentAllowed(payment: PaymentMethod, delivery: DeliveryMethod): boolean {
  const only = PAYMENT_METHODS[payment].deliveries;
  return !only || only.includes(delivery);
}

export function paymentMethodsFor(delivery: DeliveryMethod): PaymentMethod[] {
  return (Object.keys(PAYMENT_METHODS) as PaymentMethod[]).filter((p) => paymentAllowed(p, delivery));
}

/** Polish IBAN for display: "PL61 1090 1014 0000 0712 1981 2874". Accepts the number with or without PL and spaces. */
export function formatIban(raw: string): string {
  const s = raw.replace(/\s/g, "").toUpperCase();
  if (!s) return "";
  const withCc = /^\d{26}$/.test(s) ? `PL${s}` : s;
  return withCc.replace(/(.{4})/g, "$1 ").trim();
}

/** Checks the IBAN checksum (ISO 13616, mod 97). */
export function validIban(raw: string): boolean {
  const s = raw.replace(/\s/g, "").toUpperCase();
  const iban = /^\d{26}$/.test(s) ? `PL${s}` : s;
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const moved = iban.slice(4) + iban.slice(0, 4);
  let rem = 0;
  for (const ch of moved) {
    const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const d of v) rem = (rem * 10 + Number(d)) % 97;
  }
  return rem === 1;
}
