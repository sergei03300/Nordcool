import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fillCompany, getLegalDoc, isLegalPage, LEGAL_PAGES } from "@/lib/legal";
import { shopLocale } from "@/lib/shop/locale";
import { localeAlternates } from "@/lib/site";

export function generateStaticParams() {
  return LEGAL_PAGES.map((page) => ({ page }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/legal/[page]">): Promise<Metadata> {
  const { locale } = await shopLocale();
  const { page } = await params;
  if (!isLegalPage(page)) return {};
  return { title: getLegalDoc(locale, page).title, alternates: localeAlternates(locale, () => `/legal/${page}`) };
}

export default async function LegalPage({ params }: PageProps<"/[locale]/legal/[page]">) {
  const { locale } = await shopLocale();
  const { page } = await params;
  if (!isLegalPage(page)) notFound();
  const doc = getLegalDoc(locale, page);
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">{doc.title}</h1>
      {doc.sections.map((s) => (
        <section key={s.h} className="space-y-2">
          <h2 className="text-lg font-semibold">{s.h}</h2>
          {s.p.map((para, i) => (
            <p key={i} className="leading-relaxed text-zinc-700">
              {fillCompany(para).map((part, j) =>
                part.missing ? <mark key={j} className="rounded bg-amber-100 px-1 text-amber-900">{part.text}</mark> : <span key={j}>{part.text}</span>)}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}
