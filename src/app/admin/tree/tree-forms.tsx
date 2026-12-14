"use client";

import { useActionState } from "react";
import { saveMake, saveSeries, saveUnitType, type ActionState } from "../catalog-actions";

const input = "w-full rounded border border-zinc-300 px-2 py-1 text-sm";
const btn = "rounded bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50";
const init = { ok: false, message: "" } as ActionState;
const Msg = ({ s, span }: { s: ActionState; span: string }) =>
  s.message ? <p className={`text-sm ${span} ${s.ok ? "text-green-700" : "text-red-700"}`}>{s.message}</p> : null;

interface MakeRow { id: number; name: string; slug: string; sortOrder: number; isActive: boolean }
export function MakeForm({ initial }: { initial: MakeRow | null }) {
  const [state, action, pending] = useActionState(saveMake, init);
  return (
    <form action={action} className="grid gap-2 md:grid-cols-[1fr_180px_80px_90px_auto] md:items-end">
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <label className="text-xs text-zinc-600">Марка<input name="name" defaultValue={initial?.name ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Адрес (slug)<input name="slug" defaultValue={initial?.slug ?? ""} placeholder="из названия" className={`${input} font-mono`} /></label>
      <label className="text-xs text-zinc-600">Порядок<input name="sortOrder" defaultValue={initial?.sortOrder ?? 0} inputMode="numeric" className={input} /></label>
      <label className="flex items-center gap-1 text-xs text-zinc-600"><input type="checkbox" name="isActive" defaultChecked={initial?.isActive ?? true} /> на сайте</label>
      <button disabled={pending} className={btn}>{initial ? "Сохранить" : "Создать"}</button>
      <Msg s={state} span="md:col-span-5" />
    </form>
  );
}

interface TypeRow { id: number; slug: string; sortOrder: number; nameRu: string | null; namePl: string | null }
export function TypeForm({ initial }: { initial: TypeRow | null }) {
  const [state, action, pending] = useActionState(saveUnitType, init);
  return (
    <form action={action} className="grid gap-2 md:grid-cols-[1fr_1fr_160px_80px_auto] md:items-end">
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <label className="text-xs text-zinc-600">Название ru<input name="name_ru" defaultValue={initial?.nameRu ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Nazwa pl<input name="name_pl" defaultValue={initial?.namePl ?? ""} className={input} /></label>
      <label className="text-xs text-zinc-600">Адрес (slug)<input name="slug" defaultValue={initial?.slug ?? ""} placeholder="из названия pl" className={`${input} font-mono`} /></label>
      <label className="text-xs text-zinc-600">Порядок<input name="sortOrder" defaultValue={initial?.sortOrder ?? 0} inputMode="numeric" className={input} /></label>
      <button disabled={pending} className={btn}>{initial ? "Сохранить" : "Создать"}</button>
      <Msg s={state} span="md:col-span-5" />
    </form>
  );
}

interface Opt { id: number; name: string }
interface SeriesRow { id: number; makeId: number; typeId: number; name: string; slug: string; sortOrder: number; isActive: boolean }
export function SeriesForm({ initial, makes, types, makeId }: { initial: SeriesRow | null; makes: Opt[]; types: Opt[]; makeId?: number }) {
  const [state, action, pending] = useActionState(saveSeries, init);
  return (
    <form action={action} className="grid gap-2 md:grid-cols-[170px_190px_1fr_140px_70px_90px_auto] md:items-end">
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <label className="text-xs text-zinc-600">Марка
        <select name="makeId" defaultValue={initial?.makeId ?? makeId} className={input}>{makes.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
      </label>
      <label className="text-xs text-zinc-600">Тип установки
        <select name="typeId" defaultValue={initial?.typeId} className={input}>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
      </label>
      <label className="text-xs text-zinc-600">Серия<input name="name" defaultValue={initial?.name ?? ""} placeholder="SLXi" className={input} /></label>
      <label className="text-xs text-zinc-600">Адрес (slug)<input name="slug" defaultValue={initial?.slug ?? ""} placeholder="из названия" className={`${input} font-mono`} /></label>
      <label className="text-xs text-zinc-600">Порядок<input name="sortOrder" defaultValue={initial?.sortOrder ?? 0} inputMode="numeric" className={input} /></label>
      <label className="flex items-center gap-1 text-xs text-zinc-600"><input type="checkbox" name="isActive" defaultChecked={initial?.isActive ?? true} /> на сайте</label>
      <button disabled={pending} className={btn}>{initial ? "Сохранить" : "Создать"}</button>
      <Msg s={state} span="md:col-span-7" />
    </form>
  );
}
