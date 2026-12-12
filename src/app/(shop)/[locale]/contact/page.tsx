import type { Metadata } from "next";
import { Suspense } from "react";
import { COMPANY } from "@/lib/company";
import { shopLocale } from "@/lib/shop/locale";
import { localeAlternates } from "@/lib/site";
import { ContactForm } from "./contact-form";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await shopLocale();
  return { title: t.contact.title, alternates: localeAlternates(locale, () => "/contact") };
}

export default async function ContactPage() {
  const { locale, t } = await shopLocale();
  const c = t.contact;
  const missing = (v: string, key: string) => v || <mark className="rounded bg-amber-100 px-1 text-amber-900">[{key}]</mark>;
  return (
    <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[1fr_1.4fr]">
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">{c.title}</h1>
        <p className="text-zinc-700">{c.intro}</p>
        <dl className="space-y-2 text-sm">
          <div><dt className="text-zinc-500">{c.email}</dt><dd className="font-medium">{COMPANY.email ? <a href={`mailto:${COMPANY.email}`} className="text-brand-700 underline">{COMPANY.email}</a> : missing("", "email")}</dd></div>
          <div><dt className="text-zinc-500">{c.phone}</dt><dd className="font-medium">{COMPANY.phone ? <a href={`tel:${COMPANY.phone.replace(/[^\d+]/g, "")}`} className="text-brand-700 underline">{COMPANY.phone}</a> : missing("", "phone")}</dd></div>
          <div><dt className="text-zinc-500">{c.address}</dt><dd className="font-medium">{missing(COMPANY.address, "address")}</dd></div>
          {(COMPANY.name || COMPANY.nip) && <div className="pt-2 text-zinc-500">{[COMPANY.name, COMPANY.nip && `NIP ${COMPANY.nip}`].filter(Boolean).join(", ")}</div>}
        </dl>
      </section>
      <section className="space-y-4 rounded-lg bg-zinc-50 p-6">
        <h2 className="text-lg font-semibold">{c.formTitle}</h2>
        {/* The form reads ?sku= (from "ask about this part") in the browser, so the page itself stays static. */}
        <Suspense fallback={<div className="h-80 animate-pulse rounded bg-zinc-100" />}>
          <ContactForm locale={locale} c={c} privacyLabel={t.legal.privacy} />
        </Suspense>
      </section>
    </div>
  );
}
