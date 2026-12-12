// schema.org structured data and meta texts. Pure functions (tested in structured.test.ts).
import { SITE_NAME } from "@/lib/site";

export type Locale = "pl" | "ru";

/** Safe <script type="application/ld+json"> content. */
export function ldJson(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function breadcrumbList(siteUrl: string, crumbs: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${siteUrl}${encodeURI(path)}` })),
  };
}

export function organization(siteUrl: string, c: { name: string; email: string; phone: string; address: string; nip: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: SITE_NAME,
    ...(c.name ? { legalName: c.name } : {}),
    url: siteUrl,
    ...(c.email || c.phone
      ? { contactPoint: [{ "@type": "ContactPoint", contactType: "customer service", ...(c.email ? { email: c.email } : {}), ...(c.phone ? { telephone: c.phone } : {}), availableLanguage: ["pl", "ru"] }] }
      : {}),
    ...(c.address ? { address: { "@type": "PostalAddress", streetAddress: c.address, addressCountry: "PL" } } : {}),
    ...(c.nip ? { vatID: `PL${c.nip}` } : {}),
  };
}

export function website(siteUrl: string, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website-${locale}`,
    name: SITE_NAME,
    url: `${siteUrl}/${locale}`,
    inLanguage: locale,
    publisher: { "@id": `${siteUrl}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${siteUrl}/${locale}/search?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function faqPage(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
}

/** Merchant details Google uses for product rich results: delivery in Poland and the 14-day return right. */
export function offerExtras(deliveryPricePln: string | null) {
  return {
    ...(deliveryPricePln !== null
      ? {
          shippingDetails: {
            "@type": "OfferShippingDetails",
            shippingRate: { "@type": "MonetaryAmount", value: deliveryPricePln, currency: "PLN" },
            shippingDestination: { "@type": "DefinedRegion", addressCountry: "PL" },
          },
        }
      : {}),
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: "PL",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: 14,
      returnMethod: "https://schema.org/ReturnByMail",
      returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
    },
  };
}

const T = {
  pl: { oem: "OEM", fits: "Pasuje do", price: "Cena", stock: "w magazynie", order: "na zamówienie", ship: "Wysyłka InPost w Polsce" },
  ru: { oem: "OEM", fits: "Подходит для", price: "Цена", stock: "в наличии", order: "под заказ", ship: "Доставка InPost по Польше" },
};

/**
 * Meta description for a product when the admin wrote none: what it is, its numbers, what it fits, price and availability.
 * Kept under ~160 characters, cut on a word boundary.
 */
export function productMetaDescription(locale: Locale, p: { name: string; oem: string[]; models: string[]; price: string; inStock: boolean }): string {
  const t = T[locale];
  const parts = [
    p.name,
    p.oem.length ? `${t.oem} ${p.oem.slice(0, 3).join(", ")}` : "",
    p.models.length ? `${t.fits} ${p.models.slice(0, 3).join(", ")}${p.models.length > 3 ? "…" : ""}` : "",
    `${t.price} ${p.price} zł, ${p.inStock ? t.stock : t.order}`,
    t.ship,
  ].filter(Boolean);
  return clip(parts.join(". ") + ".", 160);
}

export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).replace(/[\s.,;:]+$/, "")}…`;
}
