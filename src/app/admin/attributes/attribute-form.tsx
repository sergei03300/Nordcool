"use client";

import { useActionState } from "react";
import { saveAttribute, type ActionState } from "../catalog-actions";

const input = "w-full rounded border border-zinc-300 px-2 py-1 text-sm";
export interface AttributeRow {
  id: number; code: string; kind: "number" | "text"; unit: string | null; filterable: boolean; sortOrder: number;
  nameRu: string | null; namePl: string | null;
}

export function AttributeForm({ initial }: { initial: AttributeRow | null }) {
  const [state, action, pending] = useActionState(saveAttribute, { ok: false, message: "" } as ActionState);
  return (
    <form action={action} className="grid gap-2 md:grid-cols-[1fr_1fr_150px_110px_80px_60px_auto_auto] md:items-end">
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <label className="text-xs text-zinc-600">Название ru<input name="name_ru" defaultValue={initial?.nameRu ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Nazwa pl<input name="name_pl" defaultValue={initial?.namePl ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Код<input name="code" defaultValue={initial?.code ?? ""} placeholder="из названия pl" className={`${input} font-mono`} /></label>
      <label className="text-xs text-zinc-600">Тип
        <select name="kind" defaultValue={initial?.kind ?? "text"} className={input}>
          <option value="text">текст</option>
          <option value="number">число</option>
        </select>
      </label>
      <label className="text-xs text-zinc-600">Единица<input name="unit" defaultValue={initial?.unit ?? ""} placeholder="V, mm" className={input} /></label>
      <label className="text-xs text-zinc-600">Порядок<input name="sortOrder" defaultValue={initial?.sortOrder ?? 0} inputMode="numeric" className={input} /></label>
      <label className="flex items-center gap-1 pb-1.5 text-xs text-zinc-600"><input type="checkbox" name="filterable" defaultChecked={initial?.filterable ?? true} /> фильтр</label>
      <button disabled={pending} className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50">{initial ? "Сохранить" : "Создать"}</button>
      {state.message && <p className={`text-sm md:col-span-8 ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p>}
    </form>
  );
}
