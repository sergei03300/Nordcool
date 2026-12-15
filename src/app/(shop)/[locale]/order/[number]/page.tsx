import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { formatPln } from "@/lib/shop/format";
import { shopLocale } from "@/lib/shop/locale";
import { orderPayment } from "@/lib/shop/payment-info";
import { getShopSettings } from "@/lib/shop/settings";
import { trackingUrl } from "@/lib/mail/templates";
import { ReorderButton } from "@/components/shop/reorder-button";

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
  const [items, settings] = await Promise.all([db.select().from(s.orderItems).where(eq(s.orderItems.orderId, order.id)), getShopSettings()]);
  const deliveryLabel = t.checkout.deliveryMethods[order.deliveryMethod as keyof typeof t.checkout.deliveryMethods] ?? order.deliveryMethod;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-lg bg-emerald-50 p-6">
        <h1 className="text-2xl font-semibold text-emerald-900">{t.order.thanks}</h1>
        <p className="mt-2">{t.order.number}: <span className="font-mono font-semibold">{order.number}</span></p>
        <p className="text-sm text-zinc-600">{t.order.status}: {t.order.statuses[order.status]}</p>
        {order.trackingNumber && ["shipped", "delivered"].includes(order.status) && (
          <p className="mt-1 text-sm" data-testid="tracking">{t.order.tracking}: <a href={trackingUrl(order.trackingNumber)} target="_blank" rel="noopener noreferrer" className="font-mono text-brand-700 underline">{order.trackingNumber}</a></p>
        )}
      </div>
      <PaymentInfo order={order} t={t} locale={locale} days={settings.paymentDays} />
      <table className="w-full text-sm">
        <tbody className="divide-y divide-zinc-200">
          {items.map((i) => (
            <tr key={i.id}><td className="py-2">{i.quantity} × {i.name}</td><td className="py-2 text-right">{formatPln(locale, i.unitPricePln)}</td></tr>
          ))}
          <tr><td className="py-2">{t.checkout.deliveryCost}: {deliveryLabel}</td><td className="py-2 text-right">{formatPln(locale, order.deliveryCostPln)}</td></tr>
          <tr className="font-semibold"><td className="py-2">{t.checkout.total}</td><td className="py-2 text-right">{formatPln(locale, order.totalPln)}</td></tr>
        </tbody>
      </table>
      <ReorderButton
        lines={items.filter((i) => i.productId).map((i) => ({ id: i.productId!, qty: i.quantity }))}
        label={t.order.reorder}
        cartHref={`/${locale}/cart`}
      />
    </div>
  );
}

function PaymentInfo({ order, t, locale, days }: { days: number; order: typeof s.orders.$inferSelect; t: Awaited<ReturnType<typeof shopLocale>>["t"]; locale: Awaited<ReturnType<typeof shopLocale>>["locale"] }) {
  const p = orderPayment(order.paymentProvider, days);
  const box = "rounded-lg border border-zinc-200 p-5 text-sm";
  if (order.paidAt || ["paid", "shipped", "delivered"].includes(order.status)) return <p className={box} data-testid="payment-info">{t.order.paid}</p>;
  if (order.status !== "pending") return null;
  if (!p) return <p className={box} data-testid="payment-info">{t.order.paymentSoon}</p>;
  if (p.method === "pay_on_pickup") return <p className={box} data-testid="payment-info">{t.order.payOnPickup}</p>;
  if (!p.iban) return <p className={box} data-testid="payment-info">{t.order.detailsByEmail}</p>;
  const rows: [string, string, boolean?][] = [
    [t.order.recipient, p.recipient],
    [t.order.account, p.iban, true],
    [t.order.amount, formatPln(locale, order.totalPln)],
    [t.order.reference, order.number, true],
  ];
  return (
    <section className={box} data-testid="payment-info">
      <h2 className="mb-3 text-lg font-semibold">{t.order.transferTitle}</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {rows.map(([k, v, mono]) => (
          <div key={k} className="contents">
            <dt className="text-zinc-500">{k}</dt>
            <dd className={`font-medium ${mono ? "font-mono select-all" : ""}`}>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-zinc-600">{t.order.deadline.replace("{days}", String(p.days))}</p>
    </section>
  );
}
