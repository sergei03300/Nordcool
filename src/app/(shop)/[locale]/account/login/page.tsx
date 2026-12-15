import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentCustomer } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/shop/account-paths";
import { one, shopLocale } from "@/lib/shop/locale";
import { LoginForm } from "../account-forms";

export const metadata: Metadata = { robots: { index: false } };

export default function LoginPage(props: PageProps<"/[locale]/account/login">) {
  return <Suspense fallback={<div className="mx-auto h-72 max-w-sm animate-pulse rounded-lg bg-zinc-100" />}><Login {...props} /></Suspense>;
}

async function Login({ searchParams }: PageProps<"/[locale]/account/login">) {
  const { locale, t } = await shopLocale();
  const next = safeNextPath(locale, one((await searchParams).next)) ?? "";
  if (await currentCustomer()) redirect(next || `/${locale}/account`);
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-semibold">{t.account.login}</h1>
      <LoginForm locale={locale} a={t.account} next={next} />
      <p className="text-sm"><Link href={`/${locale}/account/forgot`} className="text-brand-700 underline">{t.account.forgot}</Link></p>
      <p className="text-sm">
        {t.account.noAccount}{" "}
        <Link href={`/${locale}/account/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-brand-700 underline">{t.account.register}</Link>
      </p>
      <p className="text-xs text-zinc-500">{t.account.guestNote}</p>
    </div>
  );
}
