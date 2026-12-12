import { SITE_NAME } from "@/lib/site";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { PrintButton } from "./print-button";

// Packing list for the parcel: what to pick from the shelf and put in the box. In Polish, without prices.
export default function SlipPage(props: PageProps<"/admin/orders/[id]/slip">) {
  return <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><Slip {...props} /></Suspense>;
}

async function Slip({ params }: PageProps<"/admin/orders/[id]/slip">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [o] = await db.select().from(s.orders).where(eq(s.orders.id, id));
  if (!o) notFound();
  const items = await db.select({ sku: s.orderItems.sku, name: s.orderItems.name, quantity: s.orderItems.quantity, productId: s.orderItems.productId, weightG: s.products.weightG })
    .from(s.orderItems).leftJoin(s.products, eq(s.products.id, s.orderItems.productId)).where(eq(s.orderItems.orderId, id)).orderBy(s.orderItems.sku);
  const pieces = items.reduce((a, i) => a + i.quantity, 0);
  const weight = items.every((i) => i.weightG) ? items.reduce((a, i) => a + (i.weightG ?? 0) * i.quantity, 0) : null;
  const address = o.deliveryAddress ? Object.values(o.deliveryAddress).filter(Boolean) : [];
  return (
    <div className="mx-auto max-w-3xl space-y-6 bg-white p-6 text-sm print:max-w-none print:p-0">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Link href={`/admin/orders/${o.id}`} className="text-zinc-500 underline">← Заказ</Link>
        <PrintButton />
      </div>
      <header className="flex items-start justify-between border-b pb-3">
        <div>
          <h1 className="text-xl font-bold">Lista kompletacyjna</h1>
          <p className="font-mono text-lg">{o.number}</p>
        </div>
        <p className="text-right">{o.createdAt.toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw" })}<br />{SITE_NAME}</p>
      </header>
      <section className="grid grid-cols-2 gap-4">
        <div>
          <h2 className="text-xs font-semibold uppercase text-zinc-500">Odbiorca</h2>
          <p className="font-medium">{o.fullName}</p>
          {o.companyName && <p>{o.companyName}{o.nip && `, NIP ${o.nip}`}</p>}
          <p>{o.phone}</p><p>{o.email}</p>
        </div>
        <div>
          <h2 className="text-xs font-semibold uppercase text-zinc-500">Dostawa</h2>
          <p className="font-medium">{o.deliveryMethod}</p>
          {address.map((v, i) => <p key={i}>{v}</p>)}
        </div>
      </section>
      <table className="w-full border-collapse">
        <thead><tr className="border-b text-left text-xs uppercase text-zinc-500"><th className="w-8 py-1">✓</th><th className="py-1">SKU</th><th className="py-1">Nazwa</th><th className="py-1 text-right">Ilość</th></tr></thead>
        <tbody>
          {items.map((i, n) => (
            <tr key={n} className="border-b align-top">
              <td className="py-2"><span className="inline-block h-4 w-4 border border-zinc-500" /></td>
              <td className="py-2 font-mono">{i.sku}</td>
              <td className="py-2">{i.name}</td>
              <td className="py-2 text-right text-base font-semibold">{i.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Razem sztuk: <b>{pieces}</b>{weight !== null && <> · Waga towaru: <b>{(weight / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 2 })} kg</b></>}</p>
      <p className="pt-8 text-zinc-500">Skompletował: ______________________ &nbsp; Data: ____________</p>
    </div>
  );
}
