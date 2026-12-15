import type { ShopLocale } from "@/i18n/config";

/** Where to go after sign-in: only paths inside this shop locale, never another site. */
export function safeNextPath(locale: ShopLocale, next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith(`/${locale}/`) && next !== `/${locale}`) return null;
  if (next.startsWith("//") || next.includes("\\") || /[\u0000-\u001f]/.test(next)) return null;
  return next;
}
