// /llms.txt: Markdown map of the shop for AI assistants and AI search (catalog tree, FAQ, articles, models). Read from the DB on each request.
import { connection } from "next/server";
import { INFO_PAGES } from "@/content/info";
import { SHOP_LOCALES } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { listArticles } from "@/lib/articles";
import { buildLlmsTxt } from "@/lib/seo/llms";
import { formatPln } from "@/lib/shop/format";
import { infoDoc, infoSections, plainText } from "@/lib/shop/info-text";
import { listMakes, listSeries, modelPaths } from "@/lib/shop/tree";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getShopSettings } from "@/lib/shop/settings";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export async function GET() {
  await connection();
  const [st, makes, counts] = await Promise.all([
    getShopSettings(), listMakes(),
    db.execute(sql`select pc.equipment_model_id as id, count(*)::int as count from product_compatibility pc
      join products p on p.id = pc.product_id where p.status = 'active' group by pc.equipment_model_id`),
  ]);
  const countOf = new Map(counts.rows.map((r) => [r.id as number, r.count as number]));
  const models = (await modelPaths([...countOf.keys()])).map((m) => ({
    path: `/${m.makeSlug}/${m.typeSlug}/${m.seriesSlug}/${m.slug}`, make: m.make, modelName: m.name, count: countOf.get(m.id) ?? 0,
  }));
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
    const [series, articles] = await Promise.all([Promise.all(makes.map((m) => listSeries(locale, m.id))), listArticles(locale, 100)]);
    return {
      locale,
      tagline: t.brandTagline,
      intro: t.home.heroText,
      makes: makes.map((m, i) => ({
        slug: m.slug, name: m.name, count: m.count,
        series: series[i].map((x) => ({ path: `/${m.slug}/${x.typeSlug}/${x.slug}`, name: x.name, type: x.typeName, count: x.count })),
      })),
      articles,
      info: INFO_PAGES.map((page) => ({ page, title: infoDoc(locale, page).title })),
      faq: infoSections(locale, "faq", st).map((s) => ({ q: s.h, a: s.p.map(plainText).join(" ") })),
    };
  }));
  const body = buildLlmsTxt({ siteName: SITE_NAME, siteUrl: SITE_URL, facts, models, locales });
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
