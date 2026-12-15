"use client";

import { useActionState } from "react";
import { saveModel, type ActionState } from "../catalog-actions";

const input = "w-full rounded border border-zinc-300 px-2 py-1 text-sm";
interface M { id: number; make: string; modelName: string; seriesId: number | null; slug: string | null; sortOrder: number; yearFrom: number | null; yearTo: number | null }
export interface SeriesOpt { id: number; name: string }

/** A model belongs to a series (which gives its make and unit type). Without a series it is not shown in the catalog. */
export function ModelForm({ initial, series, seriesId }: { initial: M | null; series: SeriesOpt[]; seriesId?: number }) {
  const [state, action, pending] = useActionState(saveModel, { ok: false, message: "" } as ActionState);
  return (
    <form action={action} className="grid gap-2 md:grid-cols-[220px_1fr_150px_70px_70px_70px_auto] md:items-end">
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <input type="hidden" name="make" value={initial?.make ?? ""} />
      <label className="text-xs text-zinc-600">Серия
        <select name="seriesId" defaultValue={initial ? initial.seriesId ?? "" : seriesId ?? ""} className={input}>
          <option value="">— без серии (не в каталоге) —</option>
          {series.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <label className="text-xs text-zinc-600">Модель<input name="modelName" defaultValue={initial?.modelName ?? ""} placeholder="SLXi-300" className={input} /></label>
      <label className="text-xs text-zinc-600">Адрес (slug)<input name="slug" defaultValue={initial?.slug ?? ""} placeholder="из названия" className={`${input} font-mono`} /></label>
      <label className="text-xs text-zinc-600">Порядок<input name="sortOrder" defaultValue={initial?.sortOrder ?? 0} inputMode="numeric" className={input} /></label>
      <label className="text-xs text-zinc-600">Год с<input name="yearFrom" defaultValue={initial?.yearFrom ?? ""} inputMode="numeric" className={input} /></label>
      <label className="text-xs text-zinc-600">по<input name="yearTo" defaultValue={initial?.yearTo ?? ""} inputMode="numeric" className={input} /></label>
      <button disabled={pending} className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50">{initial ? "Сохранить" : "Создать"}</button>
      {state.message && <p className={`text-sm md:col-span-7 ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p>}
    </form>
  );
}
