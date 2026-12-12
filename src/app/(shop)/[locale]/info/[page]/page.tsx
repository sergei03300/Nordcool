import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { INFO_PAGES, type InfoPage } from "@/content/info";
import { fillCompany } from "@/lib/legal";
import { shopLocale } from "@/lib/shop/locale";
import { infoDoc, infoSections, isInfoPage, plainText } from "@/lib/shop/info-text";
import { getShopSettings } from "@/lib/shop/settings";
import { localeAlternates, SITE_URL } from "@/lib/site";
import { breadcrumbList, faqPage, ldJson } from "@/lib/seo/structured";

export function generateStaticParams() {
  return INFO_PAGES.map((page) => ({ page }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/info/[page]">): Promise<Metadata> {
  const { locale } = await shopLocale();
  const { page } = await params;
  if (!isInfoPage(page)) return {};
  return { title: infoDoc(locale, page).title, alternates: localeAlternates(locale, () => `/info/${page}`) };
}

export default async function InfoPageView({ params }: PageProps<"/[locale]/info/[page]">) {
  const { locale, t } = await shopLocale();
  const { page } = await params;
  if (!isInfoPage(page)) notFound();
  const doc = infoDoc(locale, page);
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbList(SITE_URL, [[doc.title, `/${locale}/info/${page}`]])) }} />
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

async function Sections({ page }: { page: InfoPage }) {
  const { locale } = await shopLocale();
  const sections = infoSections(locale, page, await getShopSettings());
  return (
    <>
      {page === "faq" && (
        // Questions and answers as structured data: search engines and AI answers can quote them directly.
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(faqPage(sections.map((s) => ({ q: s.h, a: s.p.map(plainText).join(" ") })))) }} />
      )}
      {sections.map((s) => (
        <section key={s.h} className="space-y-2">
          <h2 className="text-lg font-semibold">{s.h}</h2>
          {s.p.map((text, i) => (
            <p key={i} className="leading-relaxed text-zinc-700">
              {fillCompany(text).map((part, j) =>
                part.missing ? <mark key={j} className="rounded bg-amber-100 px-1 text-amber-900">{part.text}</mark> : <span key={j}>{part.text}</span>)}
            </p>
          ))}
        </section>
      ))}
    </>
  );
}
