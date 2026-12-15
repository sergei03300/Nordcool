"use client";

import { useActionState } from "react";
import { saveAssembly, type ActionState } from "../catalog-actions";

const input = "w-full rounded border border-zinc-300 px-2 py-1 text-sm";
interface A { id: number; slug: string; sortOrder: number; parentId: number | null; nameRu: string | null; namePl: string | null }

/** parents: top-level nodes a node can be put under (two levels). */
export function AssemblyForm({ initial, parents }: { initial: A | null; parents: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState(saveAssembly, { ok: false, message: "" } as ActionState);
  return (
    <form action={action} className="grid gap-2 md:grid-cols-[1fr_1fr_190px_160px_70px_auto] md:items-end">
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <label className="text-xs text-zinc-600">Название ru<input name="name_ru" defaultValue={initial?.nameRu ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Nazwa pl<input name="name_pl" defaultValue={initial?.namePl ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Входит в узел
        <select name="parentId" defaultValue={initial?.parentId ?? ""} className={input}>
          <option value="">— верхний уровень —</option>
          {parents.filter((p) => p.id !== initial?.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label className="text-xs text-zinc-600">Адрес (slug)<input name="slug" defaultValue={initial?.slug ?? ""} placeholder="из названия pl" className={`${input} font-mono`} /></label>
      <label className="text-xs text-zinc-600">Порядок<input name="sortOrder" defaultValue={initial?.sortOrder ?? 0} inputMode="numeric" className={input} /></label>
      <button disabled={pending} className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50">{initial ? "Сохранить" : "Создать"}</button>
      {state.message && <p className={`text-sm md:col-span-6 ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p>}
    </form>
  );
}
