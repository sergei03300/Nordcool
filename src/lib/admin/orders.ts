import { and, desc, eq, gte, ilike, lt, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import type { OrderFilters, OrderStatus } from "@/lib/admin/order-filters";

export { ORDERS_PER_PAGE, csvCell, orderFilterQuery, parseOrderFilters } from "@/lib/admin/order-filters";
import { ORDERS_PER_PAGE } from "@/lib/admin/order-filters";

function escapeLike(v: string) {
  return v.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Dates are calendar days in Warsaw time; "to" includes the whole day. */
function whereFor(f: OrderFilters, withStatus = true): SQL | undefined {
  const parts: (SQL | undefined)[] = [];
  if (withStatus && f.status) parts.push(eq(s.orders.status, f.status));
  if (f.q) {
    const like = `%${escapeLike(f.q)}%`;
    const digits = f.q.replace(/\D/g, "");
    parts.push(
      or(
        ilike(s.orders.number, like),
        ilike(s.orders.email, like),
        ilike(s.orders.fullName, like),
        ilike(s.orders.companyName, like),
        ilike(s.orders.nip, like),
        digits.length >= 3 ? sql`regexp_replace(coalesce(${s.orders.phone}, ''), '\\D', '', 'g') like ${`%${digits}%`}` : undefined,
      ),
    );
  }
  if (f.from) parts.push(gte(s.orders.createdAt, sql`(${f.from}::date)::timestamp at time zone 'Europe/Warsaw'`));
  if (f.to) parts.push(lt(s.orders.createdAt, sql`(${f.to}::date + 1)::timestamp at time zone 'Europe/Warsaw'`));
  return and(...parts.filter(Boolean));
}

export async function listOrders(f: OrderFilters) {
  const where = whereFor(f);
  const [rows, [{ total, sum }], counts] = await Promise.all([
    db.select().from(s.orders).where(where).orderBy(desc(s.orders.createdAt), desc(s.orders.id))
      .limit(ORDERS_PER_PAGE).offset((f.page - 1) * ORDERS_PER_PAGE),
    db.select({ total: sql<number>`count(*)::int`, sum: sql<string>`coalesce(sum(${s.orders.totalPln}), 0)::text` }).from(s.orders).where(where),
    db.select({ status: s.orders.status, n: sql<number>`count(*)::int` }).from(s.orders).where(whereFor(f, false)).groupBy(s.orders.status),
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c.n])) as Partial<Record<OrderStatus, number>>;
  return { rows, total, sum, byStatus, pages: Math.max(1, Math.ceil(total / ORDERS_PER_PAGE)) };
}

/** All matching orders with their lines, for the CSV export (capped). */
export async function exportOrders(f: OrderFilters, cap = 5000) {
  const where = whereFor(f);
  const orders = await db.select().from(s.orders).where(where).orderBy(desc(s.orders.createdAt), desc(s.orders.id)).limit(cap);
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const items = await db.select().from(s.orderItems).where(sql`${s.orderItems.orderId} = any(${`{${ids.join(",")}}`}::int[])`);
  const byOrder = new Map<number, typeof items>();
  for (const it of items) byOrder.set(it.orderId, [...(byOrder.get(it.orderId) ?? []), it]);
  return orders.map((o) => ({ order: o, items: byOrder.get(o.id) ?? [] }));
}

