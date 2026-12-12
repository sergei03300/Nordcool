"use client";

import { useState, useTransition } from "react";
import { runCatalogImport, type ImportResult } from "../import-actions";

export function ImportForm() {
  const [file, setFile] = useState<File | null>(null);
  const [archive, setArchive] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  const run = (apply: boolean) => {
    if (!file) return;
    if (apply && archive && !confirm("Товары, которых нет в файле, уйдут в архив и пропадут из магазина. Продолжить?")) return;
    const fd = new FormData();
    fd.set("file", file);
    if (apply) fd.set("apply", "yes");
    if (archive) fd.set("archiveMissing", "yes");
    start(async () => setResult(await runCatalogImport(fd)));
  };

  return (
    <div className="space-y-4" data-testid="import-form">
      <div className="flex flex-wrap items-center gap-3 rounded border border-zinc-200 bg-white p-4">
        <input type="file" accept=".csv,text/csv" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); }} className="text-sm" />
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={archive} onChange={(e) => { setArchive(e.target.checked); setResult(null); }} />
          Это полный каталог: товары, которых нет в файле, отправить в архив
        </label>
        <button type="button" disabled={!file || pending} onClick={() => run(false)} className="rounded border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50 disabled:opacity-50">Проверить</button>
        <button type="button" disabled={!file || pending || !result?.ok || result.applied} onClick={() => run(true)} className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50">Импортировать</button>
        {pending && <span className="text-sm text-zinc-500">Работаю…</span>}
      </div>

      {result && (
        <div className="space-y-3 rounded border border-zinc-200 bg-white p-4 text-sm">
          <p className={`font-medium ${result.ok ? "text-emerald-700" : "text-red-700"}`} role="status">{result.message}</p>
          {result.rows > 0 && <p className="text-zinc-600">Строк: {result.rows}. Новых SKU: {result.newSkus}, обновятся: {result.rows - result.newSkus}.</p>}
          {result.errors.length > 0 && (
            <div>
              <div className="font-medium">Ошибки</div>
              <ul className="list-disc space-y-0.5 pl-5 text-red-800">{result.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          )}
          {result.warnings.length > 0 && (
            <div>
              <div className="font-medium">Предупреждения (импорту не мешают)</div>
              <ul className="list-disc pl-5 text-zinc-600">{result.warnings.map((w) => <li key={w.title}>{w.title}: {w.count}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
