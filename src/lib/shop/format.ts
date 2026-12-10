import type { ShopLocale } from "@/i18n/config";

const intl: Record<ShopLocale, string> = { pl: "pl-PL", ru: "ru-RU" };

export function formatPln(locale: ShopLocale, value: string | number): string {
  return new Intl.NumberFormat(intl[locale], { style: "currency", currency: "PLN" }).format(Number(value));
}

/** Net from gross, rounded to grosz. Display only. */
export function netFromGross(gross: string | number, vatRate: string | number): number {
  return Math.round((Number(gross) * 100) / (1 + Number(vatRate) / 100)) / 100;
}
