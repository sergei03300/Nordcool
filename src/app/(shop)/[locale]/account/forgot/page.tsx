import type { Metadata } from "next";
import { shopLocale } from "@/lib/shop/locale";
import { ForgotForm } from "../account-forms";

export const metadata: Metadata = { robots: { index: false } };

export default async function ForgotPage() {
  const { locale, t } = await shopLocale();
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-semibold">{t.account.forgotTitle}</h1>
      <p className="text-sm text-zinc-600">{t.account.forgotNote}</p>
      <ForgotForm locale={locale} a={t.account} />
    </div>
  );
}
