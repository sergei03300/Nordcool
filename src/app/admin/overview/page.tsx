import { sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import { countByStatus, countIssues, PRODUCT_ISSUES, type ProductIssue } from "@/lib/admin/products";
import { STATUS_LABELS } from "@/lib/admin/labels";
import { mailConfigured } from "@/lib/mail/outbox";
import { COMPANY } from "@/lib/company";
import { twoFactorEnabled } from "@/lib/admin-auth";
import { validIban } from "@/lib/shop/payments";
import { getShopSettings } from "@/lib/shop/settings";

export default function OverviewPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Сводка</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><Overview /></Suspense>
    </div>
  );
}

const card = "rounded border border-zinc-200 bg-white p-4";

async function Overview() {
  const [ordersRow, byStatus, issues, mail, customers, messages] = await Promise.all([
    db.execute(sql`select
      count(*) filter (where created_at >= date_trunc('day', now()))::int as "todayN",
      coalesce(sum(total_pln) filter (where created_at >= date_trunc('day', now())), 0)::text as "todaySum",
      count(*) filter (where created_at >= now() - interval '7 days')::int as "weekN",
      coalesce(sum(total_pln) filter (where created_at >= now() - interval '7 days'), 0)::text as "weekSum",
      count(*) filter (where created_at >= now() - interval '30 days')::int as "monthN",
      coalesce(sum(total_pln) filter (where created_at >= now() - interval '30 days'), 0)::text as "monthSum",
      count(*) filter (where status = 'pending')::int as pending,
      count(*) filter (where status = 'paid')::int as "toShip"
      from orders where status not in ('cancelled', 'refunded')`),
    countByStatus(),
    countIssues(),
    db.execute(sql`select count(*) filter (where status = 'pending')::int as pending, count(*) filter (where status = 'failed')::int as failed from mail_outbox`),
    db.execute(sql`select count(*)::int as n, count(*) filter (where created_at >= now() - interval '7 days')::int as week from customers`),
    db.execute(sql`select count(*)::int as n from contact_messages where handled_at is null`),
  ]);
  const newMessages = (messages.rows[0] as { n: number }).n;
  const settings = await getShopSettings();
  const overdueRow = await db.execute(sql`select count(*)::int as n,
      to_char((now() at time zone 'Europe/Warsaw')::date - ${settings.paymentDays + 1}::int, 'YYYY-MM-DD') as cutoff
    from orders where status = 'pending' and payment_provider = 'bank_transfer' and created_at < now() - make_interval(days => ${settings.paymentDays}::int)`);
  const overdue = overdueRow.rows[0] as { n: number; cutoff: string };
  const o = ordersRow.rows[0] as Record<string, string | number>;
  const m = mail.rows[0] as { pending: number; failed: number };
  const c = customers.rows[0] as { n: number; week: number };
  const pln = (v: string | number) => `${Number(v).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} PLN`;
  const totalActive = byStatus.active ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        {([["Сегодня", "todayN", "todaySum"], ["7 дней", "weekN", "weekSum"], ["30 дней", "monthN", "monthSum"]] as const).map(([label, n, sum]) => (
          <div key={label} className={card}>
            <div className="text-sm text-zinc-500">Заказы · {label}</div>
            <div className="text-2xl font-semibold">{o[n]}</div>
            <div className="text-sm text-zinc-600">{pln(o[sum])}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className={card}>
          <h2 className="mb-2 font-semibold">Требует внимания</h2>
          <ul className="space-y-1 text-sm">
            <li><Link href="/admin/orders?status=pending" className="text-blue-700 underline">Ждут оплаты: {o.pending}</Link></li>
            <li><Link href="/admin/orders?status=paid" className="text-blue-700 underline">Оплачены, отправить: {o.toShip}</Link></li>
            {overdue.n > 0 && <li><Link href={`/admin/orders?status=pending&to=${overdue.cutoff}`} className="text-red-700 underline">Просрочена оплата переводом (больше {settings.paymentDays} дн.): {overdue.n}</Link> <span className="text-xs text-zinc-500">отмените их, чтобы вернуть товар на склад</span></li>}
            <li><Link href="/admin/messages" className={newMessages ? "text-amber-700 underline" : "text-blue-700 underline"}>Новые сообщения с сайта: {newMessages}</Link></li>
            <li>
              <Link href="/admin/mail?status=pending" className="text-blue-700 underline">Письма ждут отправки: {m.pending}</Link>
              {!mailConfigured() && m.pending > 0 && <span className="text-zinc-500"> (почта не подключена)</span>}
            </li>
            {m.failed > 0 && <li><Link href="/admin/mail?status=failed" className="text-red-700 underline">Письма с ошибкой: {m.failed}</Link></li>}
            {!COMPANY.bankAccount && <li className="text-amber-700">Номер счёта для переводов не задан (COMPANY_BANK_ACCOUNT): покупателям пишем, что реквизиты придут письмом.</li>}
            {COMPANY.bankAccount && !validIban(COMPANY.bankAccount) && <li className="text-red-700">Номер счёта COMPANY_BANK_ACCOUNT не проходит проверку IBAN.</li>}
            {!twoFactorEnabled() && <li className="text-amber-700">Вход в админку без второго фактора: создайте код командой <code>npm run admin:2fa</code> и задайте ADMIN_TOTP_SECRET.</li>}
            {!mailConfigured() && <li className="text-amber-700">Почта не подключена (SMTP_URL): письма копятся в очереди.</li>}
          </ul>
        </div>
        <div className={card}>
          <h2 className="mb-2 font-semibold">Покупатели</h2>
          <p className="text-sm">Аккаунтов: {c.n} (за 7 дней: {c.week})</p>
          <Link href="/admin/customers" className="text-sm text-blue-700 underline">Все покупатели</Link>
        </div>
        <div className={card}>
          <h2 className="mb-2 font-semibold">Каталог</h2>
          <p className="text-sm">{Object.entries(STATUS_LABELS).map(([k, l]) => `${l}: ${byStatus[k as keyof typeof byStatus] ?? 0}`).join(" · ")}</p>
          <Link href="/admin" className="text-sm text-blue-700 underline">Все товары</Link>
        </div>
      </div>

      <div className={card}>
        <h2 className="mb-1 font-semibold">Заполненность карточек</h2>
        <p className="mb-3 text-sm text-zinc-500">Считаются товары в продаже и черновики. Нажмите, чтобы открыть список и дополнить.</p>
        <ul className="grid gap-2 text-sm md:grid-cols-3">
          {(Object.keys(PRODUCT_ISSUES) as ProductIssue[]).map((k) => {
            const n = issues[k] ?? 0;
            const share = Math.round((n / Math.max(1, totalActive + (byStatus.draft ?? 0))) * 100);
            return (
              <li key={k} className="flex items-center justify-between rounded border border-zinc-100 px-3 py-2">
                <Link href={`/admin?issue=${k}`} className={n ? "text-blue-700 underline" : "text-zinc-500"}>{PRODUCT_ISSUES[k].label}</Link>
                <span className={n ? "font-medium" : "text-emerald-700"}>{n ? `${n} (${share}%)` : "✓"}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
