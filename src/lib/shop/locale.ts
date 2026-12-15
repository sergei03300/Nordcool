import { notFound } from "next/navigation";
import { locale as localeParam } from "next/root-params";
import { isShopLocale, type ShopLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

/** Current shop locale and its dictionary (Server Components only). */
export async function shopLocale() {
  const locale = await localeParam();
  if (!isShopLocale(locale)) notFound();
  return { locale: locale as ShopLocale, t: getDictionary(locale) };
}

export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
