import type * as s from "@/db/schema";
import { ORDER_STATUS_LABELS } from "@/lib/admin/labels";

export type OrderStatus = (typeof s.orderStatus.enumValues)[number];
export type OrderFilters = { status?: OrderStatus; q?: string; from?: string; to?: string; page: number };

export const ORDERS_PER_PAGE = 50;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function one(v: string | string[] | undefined) {
  return typeof v === "string" ? v : undefined;
}

/** Reads the order list filters from the URL; anything invalid is ignored. */
export function parseOrderFilters(sp: Record<string, string | string[] | undefined>): OrderFilters {
  const st = one(sp.status);
  const q = one(sp.q)?.trim().slice(0, 100) || undefined;
  const from = one(sp.from);
  const to = one(sp.to);
  const page = Math.max(1, Math.min(10_000, Number.parseInt(one(sp.page) ?? "1", 10) || 1));
  return {
    status: st && st in ORDER_STATUS_LABELS ? (st as OrderStatus) : undefined,
    q,
    from: from && DATE_RE.test(from) ? from : undefined,
    to: to && DATE_RE.test(to) ? to : undefined,
    page,
  };
}

/** Builds the query string for a filter set (page 1 is left out). */
export function orderFilterQuery(f: Partial<OrderFilters>) {
  const p = new URLSearchParams();
  if (f.status) p.set("status", f.status);
  if (f.q) p.set("q", f.q);
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  if (f.page && f.page > 1) p.set("page", String(f.page));
  const str = p.toString();
  return str ? `?${str}` : "";
}

/** CSV cell: quotes when needed, and neutralises spreadsheet formulas in customer-entered text. */
export function csvCell(v: unknown) {
  let str = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return /[",\n;\r]/.test(str) || str !== str.trim() ? `"${str.replace(/"/g, '""')}"` : str;
}
