import type { Metadata } from "next";
import { shopLocale } from "@/lib/shop/locale";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { robots: { index: false } };

export default async function CheckoutPage() {
  const { locale, t } = await shopLocale();
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">{t.checkout.title}</h1>
      <CheckoutForm locale={locale} t={t} />
    </div>
  );
}
