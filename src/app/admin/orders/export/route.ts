import { connection, type NextRequest } from "next/server";
import { ORDER_STATUS_LABELS } from "@/lib/admin/labels";
import { csvCell, exportOrders, parseOrderFilters } from "@/lib/admin/orders";

// One row per order line (orders without lines get one row), for accounting or a spreadsheet.
// The admin proxy protects /admin/*, so this route needs no extra check.
export async function GET(req: NextRequest) {
  await connection();
  const f = parseOrderFilters(Object.fromEntries(req.nextUrl.searchParams));
  const data = await exportOrders(f);
  const cols = ["number", "created_at", "status", "full_name", "company_name", "nip", "email", "phone", "delivery_method", "delivery_address",
    "subtotal_pln", "delivery_cost_pln", "total_pln", "paid_at", "sku", "item_name", "unit_price_pln", "quantity"];
  const lines = [cols.join(",")];
  for (const { order: o, items } of data) {
    const head = [o.number, o.createdAt.toISOString(), ORDER_STATUS_LABELS[o.status] ?? o.status, o.fullName, o.companyName, o.nip, o.email, o.phone,
      o.deliveryMethod, o.deliveryAddress ? Object.values(o.deliveryAddress).filter(Boolean).join(", ") : "",
      o.subtotalPln, o.deliveryCostPln, o.totalPln, o.paidAt?.toISOString()];
    const its = items.length ? items : [null];
    for (const it of its) lines.push([...head, it?.sku, it?.name, it?.unitPricePln, it?.quantity].map(csvCell).join(","));
  }
  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + lines.join("\n") + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nordcool-orders-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
