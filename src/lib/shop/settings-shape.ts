// Shop settings shape and validation (pure, testable). Stored in the database by settings.ts.
import { DEFAULT_DELIVERY_PRICING, DELIVERY_METHODS, type DeliveryMethod, type DeliveryPricing } from "./orders";
import { PAYMENT_DAYS } from "./payments";

export interface ShopSettings {
  delivery: DeliveryPricing;
  paymentDays: number;
  /** Free text shown on the delivery page and the contact page, e.g. "pon.–pt. 9–17". */
  pickupHours: string;
  /** Working days to ship items in stock after payment, e.g. "1–2". */
  shippingDays: string;
}

export const DEFAULT_SETTINGS: ShopSettings = { delivery: DEFAULT_DELIVERY_PRICING, paymentDays: PAYMENT_DAYS, pickupHours: "", shippingDays: "" };

const MONEY = /^\d{1,6}(\.\d{1,2})?$/;

/** Merges a stored value over the defaults, dropping anything malformed. */
export function normalizeSettings(raw: unknown): ShopSettings {
  const v = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof ShopSettings, unknown>>;
  const d = (v.delivery && typeof v.delivery === "object" ? v.delivery : {}) as Partial<DeliveryPricing>;
  const methods = { ...DEFAULT_DELIVERY_PRICING.methods };
  for (const k of Object.keys(DELIVERY_METHODS) as DeliveryMethod[]) {
    const m = d.methods?.[k];
    if (m && typeof m === "object") {
      methods[k] = {
        enabled: typeof m.enabled === "boolean" ? m.enabled : true,
        pricePln: typeof m.pricePln === "string" && MONEY.test(m.pricePln) ? Number(m.pricePln).toFixed(2) : methods[k].pricePln,
      };
    }
  }
  if (!Object.values(methods).some((m) => m.enabled)) methods.inpost_locker = { ...methods.inpost_locker, enabled: true };
  const free = typeof d.freeFromPln === "string" && MONEY.test(d.freeFromPln) ? Number(d.freeFromPln).toFixed(2) : null;
  const days = Number(v.paymentDays);
  return {
    delivery: { methods, freeFromPln: free },
    paymentDays: Number.isInteger(days) && days >= 1 && days <= 60 ? days : PAYMENT_DAYS,
    pickupHours: typeof v.pickupHours === "string" ? v.pickupHours.slice(0, 200) : "",
    shippingDays: typeof v.shippingDays === "string" ? v.shippingDays.slice(0, 40) : "",
  };
}

