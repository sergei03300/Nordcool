import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentCustomer } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/shop/account-paths";
import { one, shopLocale } from "@/lib/shop/locale";
import { RegisterForm } from "../account-forms";

export const metadata: Metadata = { robots: { index: false } };

export default function RegisterPage(props: PageProps<"/[locale]/account/register">) {
  return <Suspense fallback={<div className="mx-auto h-96 max-w-sm animate-pulse rounded-lg bg-zinc-100" />}><Register {...props} /></Suspense>;
}

async function Register({ searchParams }: PageProps<"/[locale]/account/register">) {
  const { locale, t } = await shopLocale();
  const next = safeNextPath(locale, one((await searchParams).next)) ?? "";
  if (await currentCustomer()) redirect(next || `/${locale}/account`);
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-semibold">{t.account.register}</h1>
      <p className="text-sm text-zinc-500">{t.account.guestNote}</p>
      <RegisterForm locale={locale} a={t.account} next={next} privacyLabel={t.legal.privacy} />
      <p className="text-sm">
        {t.account.haveAccount}{" "}
        <Link href={`/${locale}/account/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-brand-700 underline">{t.account.loginButton}</Link>
      </p>
    </div>
  );
}
