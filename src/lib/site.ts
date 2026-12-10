// Site-wide settings from the environment.
// NEXT_PUBLIC_SITE_URL: public address, e.g. https://nordcool.pl (domain not chosen yet).
// SITE_INDEXABLE=true lets search engines index the shop. Keep it off while the catalog is a demo.
import { SHOP_LOCALES, type ShopLocale } from "@/i18n/config";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const SITE_INDEXABLE = process.env.SITE_INDEXABLE === "true";

/** canonical + hreflang alternates for a page whose path depends on the locale. */
export function localeAlternates(locale: ShopLocale, path: (l: ShopLocale) => string | null) {
  const languages: Record<string, string> = {};
  for (const l of SHOP_LOCALES) {
    const p = path(l);
    if (p) languages[l] = `/${l}${p}`;
  }
  if (languages.pl) languages["x-default"] = languages.pl;
  return { canonical: `/${locale}${path(locale) ?? ""}`, languages };
}
