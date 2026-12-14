"use client";

import { useState } from "react";
import { STATUS_LABELS } from "@/lib/admin/labels";

type Opt = { id: number; name: string };

/** Bulk change controls inside the product list form; the checkboxes are named "ids". */
export function BulkBar({ total, series, assemblies, attributes, models }: {
  total: number; series: Opt[]; assemblies: Opt[]; attributes: (Opt & { unit: string | null })[]; models: Opt[];
}) {
  const [field, setField] = useState("status");
  const sel = "rounded border border-zinc-300 bg-white px-2 py-1";
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 text-sm" data-testid="bulk-bar">
      <label className="flex items-center gap-1 text-zinc-600">
        <input
          type="checkbox"
          aria-label="Выбрать все на странице"
          onChange={(e) => e.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => { c.checked = e.currentTarget.checked; })}
        />
        все на странице
      </label>
      <span className="text-zinc-500">Найдено: {total}. Отмеченным изменить:</span>
      <select name="bulkField" value={field} onChange={(e) => setField(e.target.value)} className={sel}>
        <option value="status">статус</option>
        <option value="assembly">узел</option>
        <option value="attribute">характеристику</option>
        <option value="addModel">добавить совместимую модель</option>
        <option value="removeModel">убрать совместимую модель</option>
        <option value="addSeries">добавить все модели серии</option>
        <option value="removeSeries">убрать все модели серии</option>
      </select>
      {field === "status" && (
        <select name="bulkValue" className={sel}>{Object.entries(STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      )}
      {(field === "addSeries" || field === "removeSeries") && (
        <select name="bulkValue" className={sel}>{series.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      )}
      {field === "assembly" && (
        <select name="bulkValue" className={sel}><option value="">— без узла —</option>{assemblies.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
      )}
      {field === "attribute" && (
        <>
          <select name="bulkAttribute" className={sel}>{attributes.map((a) => <option key={a.id} value={a.id}>{a.name}{a.unit ? `, ${a.unit}` : ""}</option>)}</select>
          <input name="bulkValue" placeholder="значение (пусто = убрать)" className="w-44 rounded border border-zinc-300 px-2 py-1" />
        </>
      )}
      {(field === "addModel" || field === "removeModel") && (
        <select name="bulkValue" className={sel}>{models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
      )}
      <button className="rounded bg-zinc-900 px-3 py-1 text-white">Применить</button>
    </div>
  );
}
