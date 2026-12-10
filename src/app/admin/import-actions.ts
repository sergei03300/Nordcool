"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { checkAdminAuth } from "@/lib/admin-auth";
import { ISSUE_TITLES, parseCsv, validateCatalog } from "@/lib/catalog";
import { checkSpecs, dbValidationContext, importCatalog } from "@/lib/catalog-import";

async function requireAdmin() {
  if (checkAdminAuth((await headers()).get("authorization")) !== "ok") throw new Error("Unauthorized");
}

export interface ImportResult {
  ok: boolean;
  applied: boolean;
  rows: number;
  newSkus: number;
  errors: string[];
  warnings: { title: string; count: number }[];
  message: string;
  stats?: { created: number; updated: number; archived: number };
}

const MAX_BYTES = 10 * 1024 * 1024;

/** Checks the file; with apply=true and no errors, imports it. */
export async function runCatalogImport(fd: FormData): Promise<ImportResult> {
  await requireAdmin();
  const apply = fd.get("apply") === "yes";
  const file = fd.get("file");
  const empty: ImportResult = { ok: false, applied: false, rows: 0, newSkus: 0, errors: [], warnings: [], message: "" };
  if (!(file instanceof File) || file.size === 0) return { ...empty, message: "Выберите CSV-файл" };
  if (file.size > MAX_BYTES) return { ...empty, message: "Файл больше 10 МБ" };
  const text = new TextDecoder("utf-8", { fatal: false }).decode(await file.arrayBuffer());
  const { header, rows } = parseCsv(text);
  if (!rows.length) return { ...empty, message: "В файле нет строк" };

  const ctx = await dbValidationContext();
  const result = validateCatalog(header, rows, undefined, ctx);
  const errors = result.issues.filter((i) => i.severity === "error").map((i) => `Строка ${i.line}${i.sku ? ` (${i.sku})` : ""}: ${ISSUE_TITLES[i.code] ?? i.code}. ${i.message}`);
  errors.push(...(await checkSpecs(rows)));
  const byCode = new Map<string, number>();
  for (const i of result.issues) if (i.severity === "warning") byCode.set(i.code, (byCode.get(i.code) ?? 0) + 1);
  const warnings = [...byCode].map(([code, count]) => ({ title: ISSUE_TITLES[code] ?? code, count })).sort((a, b) => b.count - a.count);
  const newSkus = rows.filter((r) => !ctx.knownSkus.has(r.sku)).length;
  const base = { rows: rows.length, newSkus, errors: errors.slice(0, 200), warnings };

  if (errors.length) return { ...base, ok: false, applied: false, message: `Ошибок: ${errors.length}. Исправьте файл, импорт не выполнен.` };
  if (!apply) return { ...base, ok: true, applied: false, message: "Ошибок нет. Можно импортировать." };

  const stats = await importCatalog(rows, { archiveMissing: fd.get("archiveMissing") === "yes" });
  if (stats.errors.length) return { ...base, ok: false, applied: false, errors: stats.errors, message: "Импорт не выполнен" };
  refresh();
  return { ...base, ok: true, applied: true, stats, message: `Готово: создано ${stats.created}, обновлено ${stats.updated}, в архив ${stats.archived}.` };
}
