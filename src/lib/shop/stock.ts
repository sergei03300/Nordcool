import { sql } from "drizzle-orm";
import type { db as Db } from "@/db";

type Tx = Pick<typeof Db, "execute">;

/** Statuses where the order no longer holds goods: its pieces go back to stock. */
export const RELEASED_STATUSES = ["cancelled", "refunded"] as const;
export const releasesStock = (status: string) => (RELEASED_STATUSES as readonly string[]).includes(status);

/**
 * Takes the order's pieces from stock, as far as there is stock (stock never goes below zero;
 * the rest is sold "on order"). Lines that already took stock are skipped, so calling twice is safe.
 */
export async function takeStock(tx: Tx, orderId: number) {
  await tx.execute(sql`
    with t as (
      select oi.id, oi.product_id, least(oi.quantity, greatest(p.stock_qty, 0)) as take
      from order_items oi join products p on p.id = oi.product_id
      where oi.order_id = ${orderId} and oi.stock_taken = 0
      for update of p
    ), u as (
      update products p set stock_qty = p.stock_qty - t.take, updated_at = now() from t where p.id = t.product_id and t.take > 0
    )
    update order_items oi set stock_taken = t.take from t where oi.id = t.id`);
}

/** Puts back exactly what the order took. Calling twice is safe. */
export async function returnStock(tx: Tx, orderId: number) {
  await tx.execute(sql`
    with t as (
      select id, product_id, stock_taken from order_items where order_id = ${orderId} and stock_taken > 0 and product_id is not null
    ), u as (
      update products p set stock_qty = p.stock_qty + t.stock_taken, updated_at = now() from t where p.id = t.product_id
    )
    update order_items oi set stock_taken = 0 from t where oi.id = t.id`);
}
