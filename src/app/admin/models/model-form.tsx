"use client";

import { useActionState } from "react";
import { saveModel, type ActionState } from "../catalog-actions";

const input = "w-full rounded border border-zinc-300 px-2 py-1 text-sm";
interface M { id: number; make: string; modelName: string; series: string | null; yearFrom: number | null; yearTo: number | null }

export function ModelForm({ initial }: { initial: M | null }) {
  const [state, action, pending] = useActionState(saveModel, { ok: false, message: "" } as ActionState);
  return (
    <form action={action} className="grid gap-2 md:grid-cols-[180px_1fr_140px_80px_80px_auto] md:items-end">
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <label className="text-xs text-zinc-600">Марка
        <input name="make" list="makes" defaultValue={initial?.make ?? ""} className={input} />
        <datalist id="makes"><option value="Thermo King" /><option value="Carrier Transicold" /></datalist>
      </label>
      <label className="text-xs text-zinc-600">Модель<input name="modelName" defaultValue={initial?.modelName ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Серия<input name="series" defaultValue={initial?.series ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Год с<input name="yearFrom" defaultValue={initial?.yearFrom ?? ""} inputMode="numeric" className={input} /></label>
      <label className="text-xs text-zinc-600">по<input name="yearTo" defaultValue={initial?.yearTo ?? ""} inputMode="numeric" className={input} /></label>
      <button disabled={pending} className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50">{initial ? "Сохранить" : "Создать"}</button>
      {state.message && <p className={`text-sm md:col-span-6 ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p>}
    </form>
  );
}
