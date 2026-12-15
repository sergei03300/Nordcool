// Info page texts (delivery, FAQ, about) with the shop settings filled in. Used by the pages, their FAQ structured data and llms.txt.
import { INFO_PAGES, infoPl, infoRu, type InfoPage } from "@/content/info";
import { fillCompany } from "@/lib/legal";
import { formatPln } from "@/lib/shop/format";
import { DELIVERY_METHODS, type DeliveryMethod } from "@/lib/shop/orders";
import type { ShopSettings } from "@/lib/shop/settings-shape";

export const isInfoPage = (v: string): v is InfoPage => (INFO_PAGES as readonly string[]).includes(v);
export const infoDoc = (locale: "pl" | "ru", page: InfoPage) => (locale === "ru" ? infoRu : infoPl)[page];

export function fillSettings(text: string, locale: "pl" | "ru", st: ShopSettings): string | null {
  const todo = locale === "ru" ? "[ЗАПОЛНИТЬ]" : "[DO UZUPEŁNIENIA]";
  if (text === "{{freeFrom}}") {
    if (st.delivery.freeFromPln === null) return null;
    const sum = formatPln(locale, st.delivery.freeFromPln);
    return locale === "ru" ? `Бесплатная доставка InPost при заказе от ${sum}.` : `Darmowa dostawa InPost przy zamówieniu od ${sum}.`;
  }
  return text
    .replace(/\{\{price:(\w+)\}\}/g, (_, m: string) => (m in DELIVERY_METHODS ? formatPln(locale, st.delivery.methods[m as DeliveryMethod].pricePln) : m))
    .replace(/\{\{days\}\}/g, String(st.paymentDays))
    .replace(/\{\{pickupHours\}\}/g, st.pickupHours || todo)
    .replace(/\{\{shippingDays\}\}/g, st.shippingDays || todo);
}

/** Sections with settings filled in; seller tokens ({{address}} ...) stay for fillCompany. Switched-off delivery methods are left out. */
export function infoSections(locale: "pl" | "ru", page: InfoPage, st: ShopSettings): { h: string; p: string[] }[] {
  const off = (Object.keys(DELIVERY_METHODS) as DeliveryMethod[]).filter((k) => !st.delivery.methods[k].enabled).map((k) => `{{price:${k}}}`);
  return infoDoc(locale, page).sections.map((s) => ({
    h: s.h,
    p: s.p.filter((para) => !off.some((tok) => para.includes(tok))).map((para) => fillSettings(para, locale, st)).filter((t): t is string => t !== null),
  }));
}

/** Plain text: seller details filled, missing ones as [field]. */
export const plainText = (text: string) => fillCompany(text).map((part) => part.text).join("");
