"use client";

import { useActionState } from "react";
import { createProduct, type FormState } from "../../actions";

const input = "w-full rounded border border-zinc-300 px-2 py-1.5 text-sm";
const init: FormState = { ok: false, message: "", errors: [] };

export function NewProductForm({ categories }: { categories: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState(createProduct, init);
  return (
    <form action={action} className="space-y-3 rounded border border-zinc-200 bg-white p-4">
      <label className="block text-sm">SKU<input name="sku" required placeholder="NC-0500" className={`${input} font-mono`} /></label>
      <label className="block text-sm">Название (ru)<input name="name_ru" required className={input} /></label>
      <label className="block text-sm">Категория
        <select name="categoryId" className={input}>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="block text-sm">Цена конкурента нетто, PLN (можно позже)<input name="competitorPricePln" inputMode="decimal" className={input} /></label>
      <button disabled={pending} className="rounded bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50">Создать</button>
      {state.errors.length > 0 && <ul className="list-disc pl-5 text-sm text-red-700">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
    </form>
  );
}
