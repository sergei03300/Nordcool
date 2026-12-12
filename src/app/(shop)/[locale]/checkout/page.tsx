import type { Metadata } from "next";
import { Suspense } from "react";
import { currentCustomer } from "@/lib/auth/session";
import { shopLocale } from "@/lib/shop/locale";
import { getShopSettings } from "@/lib/shop/settings";
import { CheckoutForm, type CheckoutProfile } from "./checkout-form";

export const metadata: Metadata = { robots: { index: false } };

export default async function CheckoutPage() {
  const { t } = await shopLocale();
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">{t.checkout.title}</h1>
      <Suspense fallback={<div className="h-60 animate-pulse rounded-lg bg-zinc-100" />}>
        <Checkout />
      </Suspense>
    </div>
  );
}

async function Checkout() {
  const { locale, t } = await shopLocale();
  const [c, settings] = await Promise.all([currentCustomer(), getShopSettings()]);
  const profile: CheckoutProfile | null = c && {
    email: c.email, fullName: c.fullName, phone: c.phone ?? "", companyName: c.companyName ?? "", nip: c.nip ?? "",
    street: c.address.street ?? "", postcode: c.address.postcode ?? "", city: c.address.city ?? "", lockerId: c.address.lockerId ?? "",
  };
  return <CheckoutForm locale={locale} t={t} profile={profile} pricing={settings.delivery} />;
}
