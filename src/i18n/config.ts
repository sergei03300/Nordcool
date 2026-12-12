// Store locales. Launch: ru, pl. Later: cs, sk, en, de, lt (add a dictionary and list them here).
export const SHOP_LOCALES = ["pl", "ru"] as const;
export type ShopLocale = (typeof SHOP_LOCALES)[number];
export const DEFAULT_LOCALE: ShopLocale = "pl";

export const isShopLocale = (v: string | undefined): v is ShopLocale => (SHOP_LOCALES as readonly (string | undefined)[]).includes(v);

/** Pick a locale from an Accept-Language header. */
export function localeFromAcceptLanguage(header: string | null): ShopLocale {
  const langs = (header ?? "")
    .split(",")
    .map((p) => p.split(";")[0].trim().toLowerCase().slice(0, 2));
  return (langs.find((l) => isShopLocale(l)) as ShopLocale | undefined) ?? DEFAULT_LOCALE;
}
