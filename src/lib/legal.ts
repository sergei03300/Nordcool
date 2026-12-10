import { legalPl } from "@/content/legal-pl";
import { legalRu } from "@/content/legal-ru";
import type { ShopLocale } from "@/i18n/config";
import { COMPANY, type CompanyField } from "./company";

export interface LegalDoc { title: string; sections: { h: string; p: string[] }[] }
export const LEGAL_PAGES = ["terms", "privacy", "returns", "cookies"] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];
export const isLegalPage = (v: string): v is LegalPage => (LEGAL_PAGES as readonly string[]).includes(v);

const docs: Record<ShopLocale, Record<string, LegalDoc>> = { pl: legalPl, ru: legalRu };
export const getLegalDoc = (locale: ShopLocale, page: LegalPage): LegalDoc => docs[locale][page];

export type Part = { text: string; missing?: boolean };
/** Splits a paragraph into text and seller fields; empty fields are marked missing. */
export function fillCompany(text: string): Part[] {
  return text.split(/(\{\{\w+\}\})/).filter(Boolean).map((chunk) => {
    const m = chunk.match(/^\{\{(\w+)\}\}$/);
    if (!m) return { text: chunk };
    const v = COMPANY[m[1] as CompanyField];
    return v ? { text: v } : { text: `[${m[1]}]`, missing: true };
  });
}
