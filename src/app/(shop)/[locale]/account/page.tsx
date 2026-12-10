import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { currentCustomer } from "@/lib/auth/session";
import { logout } from "@/lib/shop/account-actions";
import { formatPln } from "@/lib/shop/format";
import { shopLocale } from "@/lib/shop/locale";
import { DeleteAccountForm, PasswordForm, ProfileForm } from "./account-forms";

export const metadata: Metadata = { robots: { index: false } };

export default function AccountPage() {
  return <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-zinc-100" />}><Account /></Suspense>;
}

async function Account() {
  const { locale, t } = await shopLocale();
  const c = await currentCustomer();
  if (!c) redirect(`/${locale}/account/login?next=${encodeURIComponent(`/${locale}/account`)}`);
  const orders = await db.select().from(s.orders).where(eq(s.orders.customerId, c.id)).orderBy(desc(s.orders.createdAt)).limit(100);
  const a = t.account;
  const date = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "pl-PL", { dateStyle: "medium" });
  const section = "space-y-4 rounded-lg border border-zinc-200 bg-white p-5";
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{a.title}</h1>
          <p className="text-sm text-zinc-500">{a.signedInAs} {c.email}</p>
        </div>
        <form action={logout}>
          <input type="hidden" name="locale" value={locale} />
          <button className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50">{a.logout}</button>
        </form>
      </div>

      <section className={section}>
        <h2 className="text-lg font-semibold">{a.orders}</h2>
        {orders.length === 0 ? <p className="text-sm text-zinc-500">{a.noOrders}</p> : (
          <table className="w-full text-sm" data-testid="account-orders">
            <thead className="text-left text-zinc-500">
              <tr><th className="py-2 font-normal">{t.order.number}</th><th className="py-2 font-normal">{a.orderDate}</th><th className="py-2 font-normal">{t.order.status}</th><th className="py-2 text-right font-normal">{a.orderTotal}</th></tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2"><Link href={`/${locale}/order/${o.number}`} className="font-mono text-brand-700 underline">{o.number}</Link></td>
                  <td className="py-2">{date.format(o.createdAt)}</td>
                  <td className="py-2">{t.order.statuses[o.status]}</td>
                  <td className="py-2 text-right">{formatPln(locale, o.totalPln)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={section}>
        <div>
          <h2 className="text-lg font-semibold">{a.profile}</h2>
          <p className="text-sm text-zinc-500">{a.profileNote}</p>
        </div>
        <ProfileForm
          locale={locale}
          a={a}
          c={{
            fullName: c.fullName, email: c.email, phone: c.phone ?? "", companyName: c.companyName ?? "", nip: c.nip ?? "",
            street: c.address.street ?? "", postcode: c.address.postcode ?? "", city: c.address.city ?? "", lockerId: c.address.lockerId ?? "",
          }}
          labels={{
            phone: t.checkout.phone, company: t.checkout.company, nip: t.checkout.nip, street: t.checkout.street,
            postcode: t.checkout.postcode, city: t.checkout.city, lockerId: t.checkout.lockerId,
          }}
        />
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className={section}>
          <h2 className="text-lg font-semibold">{a.changePassword}</h2>
          <PasswordForm a={a} />
        </section>
        <section className={section}>
          <h2 className="text-lg font-semibold">{a.deleteTitle}</h2>
          <DeleteAccountForm locale={locale} a={a} />
        </section>
      </div>
    </div>
  );
}
