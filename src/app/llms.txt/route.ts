// /llms.txt: Markdown map of the shop for AI assistants and AI search (categories, FAQ, articles, models). Read from the DB on each request.
import { connection } from "next/server";
import { INFO_PAGES } from "@/content/info";
import { SHOP_LOCALES } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { listArticles } from "@/lib/articles";
import { buildLlmsTxt } from "@/lib/seo/llms";
import { formatPln } from "@/lib/shop/format";
import { infoDoc, infoSections, plainText } from "@/lib/shop/info-text";
import { listCategories, listModels } from "@/lib/shop/catalog";
import { getShopSettings } from "@/lib/shop/settings";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export async function GET() {
  await connection();
  const [st, models] = await Promise.all([getShopSettings(), listModels()]);
  const m = st.delivery.methods;
  const facts = [
    "Search: by OEM / original part number (spaces and dashes ignored), by shop SKU, or by refrigeration unit model.",
    `Delivery in Poland: ${[
      m.inpost_locker.enabled && `InPost parcel locker ${formatPln("pl", m.inpost_locker.pricePln)}`,
      m.inpost_courier.enabled && `InPost courier ${formatPln("pl", m.inpost_courier.pricePln)}`,
      m.pickup.enabled && "personal pickup",
    ].filter(Boolean).join(", ")}${st.delivery.freeFromPln !== null ? `; free InPost delivery from ${formatPln("pl", st.delivery.freeFromPln)}` : ""}.`,
    `Payment: bank transfer (within ${st.paymentDays} days) or on personal pickup. VAT invoice for every order.`,
    "Returns: 14 days to withdraw from a purchase for consumers.",
    "Prices in PLN including VAT; each product page shows stock (in stock / on order), OEM numbers, compatible unit models, analogs and dimensions.",
  ];
  const locales = await Promise.all(SHOP_LOCALES.map(async (locale) => {
    const t = getDictionary(locale);
    const [categories, articles] = await Promise.all([listCategories(locale), listArticles(locale, 100)]);
    return {
      locale,
      tagline: t.brandTagline,
      intro: t.home.heroText,
      categories,
      articles,
      info: INFO_PAGES.map((page) => ({ page, title: infoDoc(locale, page).title })),
      faq: infoSections(locale, "faq", st).map((s) => ({ q: s.h, a: s.p.map(plainText).join(" ") })),
    };
  }));
  const body = buildLlmsTxt({ siteName: SITE_NAME, siteUrl: SITE_URL, facts, models, locales });
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
