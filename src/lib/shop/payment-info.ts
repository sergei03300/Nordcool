import { COMPANY } from "@/lib/company";
import type { OrderPayment } from "@/lib/mail/templates";
import { formatIban, isPaymentMethod, PAYMENT_DAYS } from "./payments";

/** Payment instructions for an order, from its stored payment method and the seller's bank details. */
export function orderPayment(method: string, days = PAYMENT_DAYS): OrderPayment | undefined {
  if (!isPaymentMethod(method)) return undefined;
  if (method === "pay_on_pickup") return { method };
  return { method, recipient: [COMPANY.name, COMPANY.address].filter(Boolean).join(", "), iban: formatIban(COMPANY.bankAccount), bankName: COMPANY.bankName, days };
}
