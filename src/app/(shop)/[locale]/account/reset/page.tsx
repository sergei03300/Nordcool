import type { Metadata } from "next";
import { Suspense } from "react";
import { one, shopLocale } from "@/lib/shop/locale";
import { ResetForm } from "../account-forms";

// The token is in the URL: keep the page out of search engines and referrers.
export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default function ResetPage(props: PageProps<"/[locale]/account/reset">) {
  return <Suspense fallback={<div className="mx-auto h-72 max-w-sm animate-pulse rounded-lg bg-zinc-100" />}><Reset {...props} /></Suspense>;
}

async function Reset({ searchParams }: PageProps<"/[locale]/account/reset">) {
  const { locale, t } = await shopLocale();
  const token = one((await searchParams).token).slice(0, 100);
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-semibold">{t.account.resetTitle}</h1>
      <ResetForm locale={locale} a={t.account} token={token} />
    </div>
  );
}
