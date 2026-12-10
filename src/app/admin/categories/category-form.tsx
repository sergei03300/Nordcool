"use client";

import { useActionState } from "react";
import { saveCategory, type ActionState } from "../catalog-actions";

const input = "w-full rounded border border-zinc-300 px-2 py-1 text-sm";
interface Cat { id: number; slug: string; sortOrder: number; isActive: boolean; nameRu: string | null; namePl: string | null; descRu: string | null; descPl: string | null }

export function CategoryForm({ initial }: { initial: Cat | null }) {
  const [state, action, pending] = useActionState(saveCategory, { ok: false, message: "" } as ActionState);
  return (
    <form action={action} className="grid gap-2 md:grid-cols-[1fr_1fr_180px_70px_auto_auto] md:items-end">
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <label className="text-xs text-zinc-600">Название ru<input name="name_ru" defaultValue={initial?.nameRu ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Nazwa pl<input name="name_pl" defaultValue={initial?.namePl ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Адрес (slug)<input name="slug" defaultValue={initial?.slug ?? ""} placeholder="из названия pl" className={`${input} font-mono`} /></label>
      <label className="text-xs text-zinc-600">Порядок<input name="sortOrder" defaultValue={initial?.sortOrder ?? 0} inputMode="numeric" className={input} /></label>
      <label className="flex items-center gap-1 text-xs text-zinc-600"><input type="checkbox" name="isActive" defaultChecked={initial?.isActive ?? true} /> Видна</label>
      <button disabled={pending} className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50">{initial ? "Сохранить" : "Создать"}</button>
      <label className="text-xs text-zinc-600 md:col-span-3">Описание ru (для SEO)<textarea name="desc_ru" defaultValue={initial?.descRu ?? ""} rows={1} className={input} /></label>
      <label className="text-xs text-zinc-600 md:col-span-3">Opis pl (SEO)<textarea name="desc_pl" defaultValue={initial?.descPl ?? ""} rows={1} className={input} /></label>
      {state.message && <p className={`text-sm md:col-span-6 ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p>}
    </form>
  );
}
