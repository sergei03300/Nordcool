import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { INFO_PAGES, infoPl, infoRu, type InfoPage } from "@/content/info";
import { fillCompany } from "@/lib/legal";
import { formatPln } from "@/lib/shop/format";
import { shopLocale } from "@/lib/shop/locale";
import { Suspense } from "react";
import { DELIVERY_METHODS, type DeliveryMethod } from "@/lib/shop/orders";
import { getShopSettings, type ShopSettings } from "@/lib/shop/settings";
import { localeAlternates, SITE_URL } from "@/lib/site";
import { breadcrumbList, faqPage, ldJson } from "@/lib/seo/structured";

const isInfoPage = (v: string): v is InfoPage => (INFO_PAGES as readonly string[]).includes(v);

export function generateStaticParams() {
  return INFO_PAGES.map((page) => ({ page }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/info/[page]">): Promise<Metadata> {
  const { locale } = await shopLocale();
  const { page } = await params;
  if (!isInfoPage(page)) return {};
  return { title: (locale === "ru" ? infoRu : infoPl)[page].title, alternates: localeAlternates(locale, () => `/info/${page}`) };
}

export default async function InfoPageView({ params }: PageProps<"/[locale]/info/[page]">) {
  const { locale, t } = await shopLocale();
  const { page } = await params;
  if (!isInfoPage(page)) notFound();
  const doc = (locale === "ru" ? infoRu : infoPl)[page];
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbList(SITE_URL, [[doc.title, `/${locale}/info/${page}`]])) }} />
      {page === "faq" && (
        // Questions and answers as structured data: search engines and AI answers can quote them directly.
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(faqPage(doc.sections.map((s) => ({ q: s.h, a: s.p.join(" ") })))) }} />
      )}
      <h1 className="text-2xl font-semibold">{doc.title}</h1>
      {/* Sections read the shop settings (delivery prices, terms) from the database on each request. */}
      <Suspense fallback={<div className="h-40 animate-pulse rounded bg-zinc-100" />}>
        <Sections page={page} />
      </Suspense>
      <p className="border-t pt-4 text-sm text-zinc-600">
        <Link href={`/${locale}/contact`} className="text-brand-700 underline">{t.contact.formTitle}</Link>
      </p>
    </article>
  );
}

function fillSettings(text: string, locale: "pl" | "ru", st: ShopSettings): string | null {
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

async function Sections({ page }: { page: InfoPage }) {
  const { locale } = await shopLocale();
  const st = await getShopSettings();
  const doc = (locale === "ru" ? infoRu : infoPl)[page];
  // A delivery method switched off in the admin is not described.
  const off = (Object.keys(DELIVERY_METHODS) as DeliveryMethod[]).filter((k) => !st.delivery.methods[k].enabled).map((k) => `{{price:${k}}}`);
  return doc.sections.map((s) => (
    <section key={s.h} className="space-y-2">
      <h2 className="text-lg font-semibold">{s.h}</h2>
      {s.p.filter((para) => !off.some((tok) => para.includes(tok))).map((para, i) => {
        const text = fillSettings(para, locale, st);
        if (text === null) return null;
        return (
          <p key={i} className="leading-relaxed text-zinc-700">
            {fillCompany(text).map((part, j) =>
              part.missing ? <mark key={j} className="rounded bg-amber-100 px-1 text-amber-900">{part.text}</mark> : <span key={j}>{part.text}</span>)}
          </p>
        );
      })}
    </section>
  ));
}
