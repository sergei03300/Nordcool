// Recalculates prices for the starting stock with the owner's rule:
// our NET = competitor NET x 0.97, but never below the landed cost; our GROSS = our NET x 1.23 (23% VAT).
// Inputs:  data/source/stock-sheet-positions.json (copy of the stock sheet)
// Outputs: data/prices.csv, docs/PRICING_RECALC.md
// Run: npx tsx scripts/recalc-pricing.ts
import { readFileSync, writeFileSync } from "node:fs";
import { plnToGrosz, quotePrice, DEFAULT_VAT_PERCENT, PRICE_DISCOUNT_PERCENT, MIN_MARKUP_PERCENT } from "../src/lib/pricing";

type Row = {
  row: number; block: string; brand: string; node: string; oem: string | null; models: string;
  competitor_net_pln: number | null; stock_qty: number | null; landed_cost_pln_per_unit: number | null;
  weight_kg: number | null; competitor_url: string; duty_rate: number | null;
};

const src = JSON.parse(readFileSync("data/source/stock-sheet-positions.json", "utf-8"));
const rows: Row[] = src.rows;
const cat = new Map<string, string>([
  ["Срочный ремонт", "urgent-repair"],
  ["ТО-расходники", "service-consumables"],
  ["Корпус / капремонт", "body-overhaul"],
]);

const lines: string[] = ["sku,oem_number,block,competitor_net_pln,our_net_pln,our_gross_pln,stock_qty,landed_cost_pln_per_unit,revenue_net_pln,cost_pln,margin_net_pln,price_rule"];
const byBlock = new Map<string, { units: number; revenue: number; cost: number; skus: number }>();
let skipped = 0, skippedUnits = 0, priced = 0;
const floored: string[] = [];
let totUnits = 0, totRevenue = 0, totCost = 0, totRevenueCompetitor = 0;

for (const r of rows) {
  if (!r.oem || r.competitor_net_pln == null) { skipped++; skippedUnits += r.stock_qty ?? 0; continue; }
  priced++;
  const sku = `NC-${String(r.row - 1).padStart(4, "0")}`;
  const qty = r.stock_qty ?? 0;
  const unitCost = r.landed_cost_pln_per_unit ?? 0;
  const q = quotePrice(r.competitor_net_pln.toFixed(2), DEFAULT_VAT_PERCENT, r.landed_cost_pln_per_unit == null ? null : unitCost.toFixed(2));
  const netGrosz = plnToGrosz(q.ourNetPln);
  if (q.rule === "cost-floor") floored.push(`| ${sku} | ${r.oem} | ${q.competitorNetPln} | ${unitCost.toFixed(2)} | ${q.ourNetPln} | ${q.ourGrossPln} |`);
  const revenue = (netGrosz / 100) * qty;
  const cost = unitCost * qty;
  const margin = revenue - cost;
  lines.push([sku, r.oem, cat.get(r.block) ?? "other", r.competitor_net_pln.toFixed(2), q.ourNetPln, q.ourGrossPln, qty, unitCost.toFixed(2), revenue.toFixed(2), cost.toFixed(2), margin.toFixed(2), q.rule].join(","));
  const b = byBlock.get(r.block) ?? { units: 0, revenue: 0, cost: 0, skus: 0 };
  b.units += qty; b.revenue += revenue; b.cost += cost; b.skus += 1; byBlock.set(r.block, b);
  totUnits += qty; totRevenue += revenue; totCost += cost; totRevenueCompetitor += r.competitor_net_pln * qty;
}
writeFileSync("data/prices.csv", lines.join("\n") + "\n", "utf-8");

const f2 = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 0 });
const pct = (n: number) => (n * 100).toFixed(1) + "%";
const md: string[] = [];
md.push("# Пересчёт цен: правило −3% от нетто конкурента, но не ниже себестоимости");
md.push("");
md.push(`Правило: наша цена нетто = цена конкурента нетто × ${(100 - PRICE_DISCOUNT_PERCENT) / 100}; брутто = нетто × ${(100 + DEFAULT_VAT_PERCENT) / 100} (НДС ${DEFAULT_VAT_PERCENT}%).`);
md.push("");
md.push(`Цена никогда не ниже себестоимости (решение владельца 2026-12-10). Если −3% дают цену ниже себестоимости, правило −3% не применяется: цена нетто = себестоимость + ${MIN_MARKUP_PERCENT}%, с округлением вверх до гроша.`);
md.push("");
md.push("Источник: data/source/stock-sheet-positions.json (стартовый склад, ревизия 9). Скрипт: scripts/recalc-pricing.ts.");
md.push("");
md.push("## Итоги по стартовому складу (PLN)");
md.push("");
md.push("| Показатель | Значение |");
md.push("|---|---|");
md.push(`| Позиций с OEM-номером и ценой | ${priced} |`);
md.push(`| Позиций пропущено (нет OEM или цены) | ${skipped} (штук: ${skippedUnits}) |`);
md.push(`| Штук на складе | ${f2(totUnits)} |`);
md.push(`| Выручка по нашим ценам, нетто | ${f2(totRevenue)} |`);
md.push(`| Выручка по ценам конкурента, нетто (для сравнения) | ${f2(totRevenueCompetitor)} |`);
md.push(`| Себестоимость (с морем и пошлиной), PLN | ${f2(totCost)} |`);
md.push(`| Валовая прибыль при продаже всего склада, нетто | ${f2(totRevenue - totCost)} |`);
md.push(`| Валовая маржа от нетто | ${pct(totRevenue ? (totRevenue - totCost) / totRevenue : 0)} |`);
md.push("");
md.push("## По блокам");
md.push("");
md.push("| Блок | Позиций | Штук | Выручка нетто | Себестоимость | Маржа от нетто |");
md.push("|---|---|---|---|---|---|");
for (const [k, b] of byBlock) {
  md.push(`| ${k} | ${b.skus} | ${f2(b.units)} | ${f2(b.revenue)} | ${f2(b.cost)} | ${pct(b.revenue ? (b.revenue - b.cost) / b.revenue : 0)} |`);
}
md.push("");
md.push(`## Цена поднята до себестоимости (${floored.length})`);
md.push("");
if (floored.length) {
  md.push("| SKU | OEM | Конкурент нетто | Себестоимость | Наша нетто | Наша брутто |");
  md.push("|---|---|---|---|---|---|");
  md.push(...floored);
} else md.push("Нет таких позиций.");
md.push("");
md.push("## Примечания");
md.push("- Количества — гипотеза владельца, не данные о продажах.");
md.push("- Себестоимость — формула из таблицы: цена Китая (или доля от цены конкурента) + фрахт + пошлина + брокер.");
md.push("- Бизнес-план считал валовую маржу около 75% от старой базовой цены. Здесь цифры по новому правилу.");
md.push("- Позиции из раздела выше дороже, чем у конкурента: у конкурента они дешевле нашей себестоимости.");
writeFileSync("docs/PRICING_RECALC.md", md.join("\n") + "\n", "utf-8");
console.log("priced:", priced, "skipped:", skipped, "units:", totUnits, "revenue net:", f2(totRevenue), "cost:", f2(totCost), "margin:", pct((totRevenue - totCost) / totRevenue));
