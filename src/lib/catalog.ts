// Catalog CSV parsing and validation, shared by the import script and its tests.
// Column layout: docs/CATALOG_TEMPLATE.csv.
import { parseSpecs } from "./attributes";
import { isValidImageUrl } from "./media";
import { plnToGrosz, quotePrice } from "./pricing";

export const CATALOG_COLUMNS = [
  "sku", "status", "brand", "category_slug", "oem_numbers", "interchange_numbers",
  "name_ru", "name_pl", "short_description_ru", "short_description_pl", "description_ru", "description_pl",
  "equipment_models", "analog_skus", "accessory_skus", "kit_skus",
  "competitor_net_pln", "competitor_url", "vat_rate", "stock_qty",
  "weight_g", "length_mm", "width_mm", "height_mm", "image_urls",
] as const;

/** Optional columns: landed_cost_pln (net landed cost per unit; when absent, data/prices.csv is used), assembly_slug
 * and specs (characteristics "code=value;code=value"; codes from /admin/attributes, checked by the import). */
export const OPTIONAL_COLUMNS = ["landed_cost_pln", "assembly_slug", "specs"] as const;

export type CatalogRow = Record<(typeof CATALOG_COLUMNS)[number], string>;

/** Store categories. Slugs are referenced by category_slug in the catalog. */
export const CATEGORIES: Record<string, { ru: string; pl: string }> = {
  "urgent-repair": { ru: "Срочный ремонт", pl: "Pilne naprawy" },
  "service-consumables": { ru: "Расходники для ТО", pl: "Materiały eksploatacyjne do serwisu" },
  "body-overhaul": { ru: "Корпус и капремонт", pl: "Obudowa i remont kapitalny" },
};

/** Default assembly groups, created by the import. Referenced by the optional assembly_slug column. Editable in /admin/assemblies. */
export const ASSEMBLIES: Record<string, { ru: string; pl: string }> = {
  engine: { ru: "Двигатель", pl: "Silnik" },
  compressor: { ru: "Компрессор", pl: "Sprężarka" },
  condenser: { ru: "Конденсатор и радиатор", pl: "Skraplacz i chłodnica" },
  evaporator: { ru: "Испаритель", pl: "Parownik" },
  "refrigeration-circuit": { ru: "Холодильный контур", pl: "Obieg chłodniczy" },
  drive: { ru: "Привод: ремни, муфта, ролики", pl: "Napęd: paski, sprzęgło, rolki" },
  electrical: { ru: "Электрика и управление", pl: "Elektryka i sterowanie" },
  "fuel-exhaust": { ru: "Топливо и выхлоп", pl: "Paliwo i wydech" },
  body: { ru: "Корпус", pl: "Obudowa" },
};

export const PRODUCT_STATUSES = ["draft", "active", "archived"] as const;

/** Minimal RFC 4180 CSV parser (quoted fields, doubled quotes, CRLF). */
export function parseCsv(text: string): { header: string[]; rows: Record<string, string>[] } {
  const all: string[][] = [];
  let row: string[] = [], field = "", q = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); all.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || row.length) { row.push(field); all.push(row); }
  const [header = [], ...body] = all;
  const rows = body
    .filter((r) => r.some((v) => v.trim() !== ""))
    .map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
  return { header: header.map((h) => h.trim()), rows };
}

/** Split a ";"-separated list cell. */
export const splitList = (v: string | undefined) =>
  (v ?? "").split(";").map((x) => x.trim()).filter(Boolean);

export type Severity = "error" | "warning";
export interface Issue {
  severity: Severity;
  line: number; // line in the CSV file (header is line 1); 0 = whole file
  sku: string;
  code: string;
  message: string;
}

export const ISSUE_TITLES: Record<string, string> = {
  missing_column: "Нет колонки в файле",
  missing_sku: "Пустой SKU",
  duplicate_sku: "SKU повторяется",
  bad_status: "Неизвестный статус",
  bad_category: "Неизвестная или пустая категория",
  bad_price: "Цена конкурента пустая или неверная",
  bad_vat: "Ставка НДС неверная",
  bad_number: "Число в неверном формате",
  bad_model: "Модель техники не в формате «Марка|Модель»",
  bad_relation: "Ссылка на SKU, которого нет в каталоге",
  self_relation: "Товар ссылается сам на себя",
  bad_url: "Ссылка не начинается с http(s)://",
  no_name: "Нет названия ни на одном языке",
  no_oem: "Нет OEM-номера",
  duplicate_oem: "OEM-номер есть у нескольких товаров",
  no_name_pl: "Нет названия на польском",
  no_description: "Нет описания (ru или pl)",
  no_weight: "Нет веса",
  no_dimensions: "Нет габаритов",
  no_images: "Нет фото",
  no_models: "Нет совместимых моделей",
  bad_cost: "Себестоимость в неверном формате",
  bad_assembly: "Неизвестный узел (assembly_slug)",
  bad_specs: "Характеристики (specs) в неверном формате: code=value;code=value",
  cost_floor: "−3% ниже себестоимости: цена = себестоимость + 20%",
  no_cost: "Нет себестоимости: защита «не ниже себестоимости» не работает",
  active_incomplete: "Статус active, но карточка неполная",
};

export interface ValidationResult {
  issues: Issue[];
  errors: number;
  warnings: number;
  rows: number;
}

const INT_RE = /^\d+$/;

/**
 * Validate catalog rows. Errors block the import; warnings are listed in the report.
 * landedCost: optional map SKU -> landed cost per unit in PLN (from data/prices.csv).
 */
/** What already exists in the database; lets a file reference products, categories and assemblies it does not contain. */
export interface ValidationContext {
  knownSkus?: Set<string>;
  categories?: Set<string>;
  assemblies?: Set<string>;
}

export function validateCatalog(
  header: string[],
  rows: Record<string, string>[],
  landedCost?: Map<string, number>,
  ctx: ValidationContext = {},
): ValidationResult {
  const categoryOk = (slug: string) => Boolean(CATEGORIES[slug]) || Boolean(ctx.categories?.has(slug));
  const assemblyOk = (slug: string) => Boolean(ASSEMBLIES[slug]) || Boolean(ctx.assemblies?.has(slug));
  const issues: Issue[] = [];
  const add = (severity: Severity, line: number, sku: string, code: string, message: string) =>
    issues.push({ severity, line, sku, code, message });

  for (const col of CATALOG_COLUMNS) {
    if (!header.includes(col)) add("error", 1, "", "missing_column", `Нет колонки "${col}"`);
  }

  const skuLines = new Map<string, number[]>();
  rows.forEach((r, i) => {
    if (r.sku) skuLines.set(r.sku, [...(skuLines.get(r.sku) ?? []), i + 2]);
  });
  const oemOwners = new Map<string, string[]>();

  rows.forEach((r, i) => {
    const line = i + 2;
    const sku = r.sku ?? "";
    const err = (code: string, msg: string) => add("error", line, sku, code, msg);
    const warn = (code: string, msg: string) => add("warning", line, sku, code, msg);

    if (!sku) err("missing_sku", "SKU пустой");
    else if ((skuLines.get(sku)?.length ?? 0) > 1) err("duplicate_sku", `SKU также в строках ${skuLines.get(sku)!.filter((l) => l !== line).join(", ")}`);

    const status = r.status || "draft";
    if (!PRODUCT_STATUSES.includes(status as (typeof PRODUCT_STATUSES)[number])) err("bad_status", `Статус "${r.status}"`);
    if (!r.category_slug || !categoryOk(r.category_slug)) err("bad_category", `Категория "${r.category_slug ?? ""}"`);
    if (r.assembly_slug && !assemblyOk(r.assembly_slug)) err("bad_assembly", `Узел "${r.assembly_slug}"`);
    if (r.specs) for (const e of parseSpecs(r.specs).errors) err("bad_specs", e);

    const cost = landedCostFor(r, landedCost);
    let costOk = true;
    if (cost) { try { plnToGrosz(cost); } catch { costOk = false; err("bad_cost", `landed_cost_pln "${cost}"`); } }
    let quote: ReturnType<typeof quotePrice> | null = null;
    try {
      if (!r.competitor_net_pln) throw new Error("empty");
      quote = quotePrice(r.competitor_net_pln, /^\d+$/.test(r.vat_rate ?? "") ? Number(r.vat_rate) : 23, costOk ? cost : null);
      if (plnToGrosz(r.competitor_net_pln) === 0) err("bad_price", "Цена конкурента 0");
    } catch {
      err("bad_price", `Цена "${r.competitor_net_pln ?? ""}"`);
    }
    if (r.vat_rate && !(INT_RE.test(r.vat_rate) && Number(r.vat_rate) <= 100)) err("bad_vat", `НДС "${r.vat_rate}"`);

    for (const col of ["stock_qty", "weight_g", "length_mm", "width_mm", "height_mm"] as const) {
      if (r[col] && !INT_RE.test(r[col])) err("bad_number", `${col} = "${r[col]}" (нужно целое число ≥ 0)`);
    }

    for (const m of splitList(r.equipment_models)) {
      const [make, ...rest] = m.split("|");
      if (!make?.trim() || !rest.join("|").trim()) err("bad_model", `"${m}"`);
    }

    for (const col of ["analog_skus", "accessory_skus", "kit_skus"] as const) {
      for (const ref of splitList(r[col])) {
        if (ref === sku) err("self_relation", `${col}: ${ref}`);
        else if (!skuLines.has(ref) && !ctx.knownSkus?.has(ref)) err("bad_relation", `${col}: ${ref}`);
      }
    }

    if (r.competitor_url && !/^https?:\/\//i.test(r.competitor_url)) err("bad_url", r.competitor_url);
    for (const url of splitList(r.image_urls)) {
      if (!isValidImageUrl(url)) err("bad_url", url);
    }

    if (!r.name_ru && !r.name_pl) err("no_name", "Пустые name_ru и name_pl");

    // Warnings: the card can be imported, but is not ready for sale.
    const oems = splitList(r.oem_numbers);
    if (oems.length === 0) warn("no_oem", "oem_numbers пустой");
    for (const o of oems) {
      const key = o.toUpperCase().replace(/[\s-]/g, "");
      oemOwners.set(key, [...(oemOwners.get(key) ?? []), sku]);
    }
    const gaps: string[] = [];
    if (!r.name_pl) { warn("no_name_pl", "name_pl пустой"); gaps.push("name_pl"); }
    if (!r.description_ru || !r.description_pl) { warn("no_description", [!r.description_ru && "description_ru", !r.description_pl && "description_pl"].filter(Boolean).join(", ") + " пустой"); gaps.push("описание"); }
    if (!r.weight_g) { warn("no_weight", "weight_g пустой"); gaps.push("вес"); }
    if (!r.length_mm || !r.width_mm || !r.height_mm) { warn("no_dimensions", "Нет длины, ширины или высоты"); gaps.push("габариты"); }
    if (splitList(r.image_urls).length === 0) { warn("no_images", "image_urls пустой"); gaps.push("фото"); }
    if (splitList(r.equipment_models).length === 0) warn("no_models", "equipment_models пустой");
    if (status === "active" && gaps.length) warn("active_incomplete", `Не хватает: ${gaps.join(", ")}`);

    if (!cost) warn("no_cost", "Себестоимость не указана");
    else if (quote?.rule === "cost-floor") {
      warn("cost_floor", `Конкурент ${quote.competitorNetPln} нетто, −3% ниже себестоимости ${cost}. Наша цена: ${quote.ourNetPln} нетто, ${quote.ourGrossPln} брутто`);
    }
  });

  for (const [oem, skus] of oemOwners) {
    if (skus.length > 1) {
      for (const sku of skus) {
        const line = skuLines.get(sku)?.[0] ?? 0;
        add("warning", line, sku, "duplicate_oem", `${oem} также у ${skus.filter((s) => s !== sku).join(", ")}`);
      }
    }
  }

  issues.sort((a, b) => (a.severity === b.severity ? a.line - b.line : a.severity === "error" ? -1 : 1));
  return {
    issues,
    errors: issues.filter((x) => x.severity === "error").length,
    warnings: issues.filter((x) => x.severity === "warning").length,
    rows: rows.length,
  };
}

/** Landed cost for a row: the catalog column wins, then data/prices.csv. Returns "" when unknown. */
export function landedCostFor(r: Record<string, string>, landedCost?: Map<string, number>): string {
  if (r.landed_cost_pln) return r.landed_cost_pln;
  const v = landedCost?.get(r.sku);
  return v === undefined ? "" : v.toFixed(2);
}

/** Markdown report: summary by issue type, then every error. Full list goes to the CSV. */
export function renderReport(result: ValidationResult, source: string, date: string): string {
  const byCode = new Map<string, Issue[]>();
  for (const i of result.issues) byCode.set(i.code, [...(byCode.get(i.code) ?? []), i]);
  const lines: string[] = [
    "# Отчёт проверки каталога",
    "",
    `Файл: \`${source}\`. Проверено: ${date}. Скрипт: \`npx tsx scripts/validate-catalog.ts\`.`,
    "",
    `- Строк: ${result.rows}`,
    `- Ошибок: ${result.errors}${result.errors ? " (импорт остановится, пока они не исправлены)" : " (импорт возможен)"}`,
    `- Предупреждений: ${result.warnings} (импорт возможен, но карточки не готовы к продаже)`,
    "",
    "Полный список по каждой строке: `data/catalog-validation.csv`.",
    "",
    "## Сводка",
    "",
    "| Тип | Проблема | Строк | Примеры SKU |",
    "|---|---|---|---|",
  ];
  const ordered = [...byCode.entries()].sort((a, b) =>
    a[1][0].severity === b[1][0].severity ? b[1].length - a[1].length : a[1][0].severity === "error" ? -1 : 1);
  for (const [code, list] of ordered) {
    const sample = [...new Set(list.map((i) => i.sku || `строка ${i.line}`))].slice(0, 5).join(", ");
    lines.push(`| ${list[0].severity === "error" ? "Ошибка" : "Предупреждение"} | ${ISSUE_TITLES[code] ?? code} | ${list.length} | ${sample} |`);
  }
  if (result.issues.length === 0) lines.push("| — | Проблем нет | 0 | |");

  const errors = result.issues.filter((i) => i.severity === "error");
  if (errors.length) {
    lines.push("", "## Ошибки", "", "| Строка | SKU | Проблема | Подробности |", "|---|---|---|---|");
    for (const e of errors.slice(0, 200)) lines.push(`| ${e.line} | ${e.sku} | ${ISSUE_TITLES[e.code] ?? e.code} | ${e.message.replace(/\|/g, "\\|")} |`);
    if (errors.length > 200) lines.push(`| … | | ещё ${errors.length - 200} | см. CSV |`);
  }
  const neg = byCode.get("cost_floor");
  if (neg?.length) {
    lines.push("", "## Цена: себестоимость + 20%", "", "Цена никогда не ниже себестоимости. У этих позиций −3% от конкурента ниже себестоимости, поэтому правило −3% не применяется и цена = себестоимость + 20%:", "", "| SKU | Подробности |", "|---|---|");
    for (const i of neg) lines.push(`| ${i.sku} | ${i.message} |`);
  }
  return lines.join("\n") + "\n";
}

export function issuesToCsv(issues: Issue[]): string {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    "severity,line,sku,code,problem,details",
    ...issues.map((i) => [i.severity, i.line, i.sku, i.code, ISSUE_TITLES[i.code] ?? i.code, i.message].map(esc).join(",")),
  ].join("\n") + "\n";
}

const PL_MAP: Record<string, string> = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };

/** URL slug; keeps Cyrillic, transliterates Polish letters. */
export function slugify(s: string): string {
  return (
    s.toLowerCase()
      .replace(/[ąćęłńóśźż]/g, (c) => PL_MAP[c])
      .replace(/[^a-z0-9а-яё]+/gi, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 150) || "item"
  );
}
