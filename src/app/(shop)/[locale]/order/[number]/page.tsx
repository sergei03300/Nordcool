import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { formatPln } from "@/lib/shop/format";
import { shopLocale } from "@/lib/shop/locale";

export const metadata: Metadata = { robots: { index: false } };

export default function OrderPage(props: PageProps<"/[locale]/order/[number]">) {
  return <Suspense fallback={null}><Order {...props} /></Suspense>;
}

async function Order({ params }: PageProps<"/[locale]/order/[number]">) {
  const { locale, t } = await shopLocale();
  const number = (await params).number;
  if (!/^NC-\d{6}-[A-Z0-9]{6}$/.test(number)) notFound();
  const [order] = await db.select().from(s.orders).where(eq(s.orders.number, number));
  if (!order) notFound();
  const items = await db.select().from(s.orderItems).where(eq(s.orderItems.orderId, order.id));
  const deliveryLabel = t.checkout.deliveryMethods[order.deliveryMethod as keyof typeof t.checkout.deliveryMethods] ?? order.deliveryMethod;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-lg bg-emerald-50 p-6">
        <h1 className="text-2xl font-semibold text-emerald-900">{t.order.thanks}</h1>
        <p className="mt-2">{t.order.number}: <span className="font-mono font-semibold">{order.number}</span></p>
        <p className="text-sm text-zinc-600">{t.order.status}: {t.order.statuses[order.status]}</p>
        <p className="mt-2 text-sm text-zinc-600">{t.order.paymentSoon}</p>
      </div>
      <table className="w-full text-sm">
        <tbody className="divide-y divide-zinc-200">
          {items.map((i) => (
            <tr key={i.id}><td className="py-2">{i.quantity} × {i.name}</td><td className="py-2 text-right">{formatPln(locale, i.unitPricePln)}</td></tr>
          ))}
          <tr><td className="py-2">{t.checkout.deliveryCost}: {deliveryLabel}</td><td className="py-2 text-right">{formatPln(locale, order.deliveryCostPln)}</td></tr>
          <tr className="font-semibold"><td className="py-2">{t.checkout.total}</td><td className="py-2 text-right">{formatPln(locale, order.totalPln)}</td></tr>
        </tbody>
      </table>
    </div>
  );
}
