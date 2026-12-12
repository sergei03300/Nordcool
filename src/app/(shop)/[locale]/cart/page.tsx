import type { Metadata } from "next";
import { shopLocale } from "@/lib/shop/locale";
import { CartView } from "./cart-view";

export const metadata: Metadata = { robots: { index: false } };

export default async function CartPage() {
  const { locale, t } = await shopLocale();
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">{t.cart.title}</h1>
      <CartView locale={locale} t={t} />
    </div>
  );
}
