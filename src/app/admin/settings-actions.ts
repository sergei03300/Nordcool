"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { checkAdminAuth } from "@/lib/admin-auth";
import { DELIVERY_METHODS, type DeliveryMethod } from "@/lib/shop/orders";
import { getShopSettings, saveShopSettings } from "@/lib/shop/settings";

export type SettingsState = { ok: boolean; errors?: string[] };

const MONEY = /^\d{1,6}([.,]\d{1,2})?$/;

export async function saveSettings(_prev: SettingsState, fd: FormData): Promise<SettingsState> {
  if (checkAdminAuth((await headers()).get("authorization")) !== "ok") throw new Error("Unauthorized");
  const str = (k: string) => String(fd.get(k) ?? "").trim();
  const errors: string[] = [];
  const current = await getShopSettings();
  const methods = { ...current.delivery.methods };
  for (const k of Object.keys(DELIVERY_METHODS) as DeliveryMethod[]) {
    const price = str(`price_${k}`).replace(",", ".");
    if (!MONEY.test(price)) errors.push(`Цена доставки «${k}»: число, например 15.99`);
    methods[k] = { enabled: fd.get(`enabled_${k}`) === "on", pricePln: MONEY.test(price) ? Number(price).toFixed(2) : methods[k].pricePln };
  }
  if (!Object.values(methods).some((m) => m.enabled)) errors.push("Нужен хотя бы один способ доставки");
  const free = str("freeFromPln").replace(",", ".");
  if (free && !MONEY.test(free)) errors.push("Бесплатная доставка от: число или пусто");
  const days = Number(str("paymentDays"));
  if (!Number.isInteger(days) || days < 1 || days > 60) errors.push("Срок оплаты: от 1 до 60 дней");
  if (errors.length) return { ok: false, errors };
  await saveShopSettings({
    delivery: { methods, freeFromPln: free ? Number(free).toFixed(2) : null },
    paymentDays: days,
    pickupHours: str("pickupHours").slice(0, 200),
    shippingDays: str("shippingDays").slice(0, 40),
  });
  refresh();
  return { ok: true };
}
