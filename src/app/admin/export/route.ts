import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";
import { CATALOG_COLUMNS, OPTIONAL_COLUMNS } from "@/lib/catalog";

// Exports the catalog from the database in the import format (docs/CATALOG_TEMPLATE.csv) plus landed_cost_pln, assembly_slug and specs.
// The admin proxy protects /admin/*, so this route needs no extra check.
export async function GET() {
  await connection();
  const rows = (await db.execute(sql`
    select p.sku, p.status, b.name as brand,
      (select string_agg(a.number, ';' order by a.id) from product_aliases a where a.product_id = p.id and a.kind = 'oem') as oem_numbers,
      (select string_agg(a.number, ';' order by a.id) from product_aliases a where a.product_id = p.id and a.kind = 'interchange') as interchange_numbers,
      ru.name as name_ru, pl.name as name_pl, ru.short_description as short_description_ru, pl.short_description as short_description_pl,
      ru.description as description_ru, pl.description as description_pl,
      (select string_agg(m.make || '|' || m.model_name, ';' order by m.make, m.model_name) from product_compatibility pc
        join equipment_models m on m.id = pc.equipment_model_id where pc.product_id = p.id) as equipment_models,
      ${relList("analog")} as analog_skus, ${relList("accessory")} as accessory_skus, ${relList("kit")} as kit_skus,
      p.competitor_price_pln as competitor_net_pln, '' as competitor_url, p.vat_rate::int as vat_rate, p.stock_qty,
      p.weight_g, p.length_mm, p.width_mm, p.height_mm,
      (select string_agg(x, ';') from jsonb_array_elements_text(p.image_urls) x) as image_urls,
      p.landed_cost_pln, a.slug as assembly_slug,
      (select string_agg(at.code || '=' || replace(pa.value, ';', ','), ';' order by at.sort_order, at.id)
        from product_attributes pa join attributes at on at.id = pa.attribute_id where pa.product_id = p.id) as specs
    from products p
    left join assemblies a on a.id = p.assembly_id
    left join brands b on b.id = p.brand_id
    left join product_translations ru on ru.product_id = p.id and ru.locale = 'ru'
    left join product_translations pl on pl.product_id = p.id and pl.locale = 'pl'
    order by p.sku`)).rows as Record<string, unknown>[];

  // category_slug belongs to the old category catalog: accepted by the import, not exported.
  const cols = [...CATALOG_COLUMNS, ...OPTIONAL_COLUMNS.filter((c) => c !== "category_slug")];
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n;]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n") + "\n";
  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="briholm-catalog-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

function relList(kind: string) {
  return sql`(select string_agg(t.sku, ';' order by r.sort_order) from product_relations r
    join products t on t.id = r.to_product_id where r.from_product_id = p.id and r.kind = ${kind})`;
}
