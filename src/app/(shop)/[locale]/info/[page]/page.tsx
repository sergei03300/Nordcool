import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { INFO_PAGES, infoPl, infoRu, type InfoPage } from "@/content/info";
import { fillCompany } from "@/lib/legal";
import { formatPln } from "@/lib/shop/format";
import { shopLocale } from "@/lib/shop/locale";
import { DELIVERY_METHODS, type DeliveryMethod } from "@/lib/shop/orders";
import { PAYMENT_DAYS } from "@/lib/shop/payments";
import { localeAlternates } from "@/lib/site";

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
  // Shop values first (delivery prices, payment term), then seller details (highlighted when missing).
  const fill = (text: string) =>
    text
      .replace(/\{\{price:(\w+)\}\}/g, (_, m: string) => (m in DELIVERY_METHODS ? formatPln(locale, DELIVERY_METHODS[m as DeliveryMethod].pricePln) : m))
      .replace(/\{\{days\}\}/g, String(PAYMENT_DAYS));
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">{doc.title}</h1>
      {doc.sections.map((s) => (
        <section key={s.h} className="space-y-2">
          <h2 className="text-lg font-semibold">{s.h}</h2>
          {s.p.map((para, i) => (
            <p key={i} className="leading-relaxed text-zinc-700">
              {fillCompany(fill(para)).map((part, j) =>
                part.missing ? <mark key={j} className="rounded bg-amber-100 px-1 text-amber-900">{part.text}</mark> : <span key={j}>{part.text}</span>)}
            </p>
          ))}
        </section>
      ))}
      <p className="border-t pt-4 text-sm text-zinc-600">
        <Link href={`/${locale}/contact`} className="text-brand-700 underline">{t.contact.formTitle}</Link>
      </p>
    </article>
  );
}
