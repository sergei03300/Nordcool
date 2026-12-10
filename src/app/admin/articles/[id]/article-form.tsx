"use client";

import { startTransition, useActionState } from "react";
import { saveArticle, type ArticleState } from "../../article-actions";

interface Loc { title: string; slug: string; excerpt: string; body: string; seoTitle: string; seoDesc: string }
export interface ArticleFormData { id: number; status: string; coverUrl: string; publishedAt: string; skus: string; ru: Loc; pl: Loc }

const input = "w-full rounded border border-zinc-300 px-2 py-1.5 text-sm";
const label = "block space-y-1 text-xs font-medium text-zinc-600";

export function ArticleForm({ initial }: { initial: ArticleFormData }) {
  const [state, action, pending] = useActionState(saveArticle.bind(null, initial.id), { ok: false, message: "", errors: [] } as ArticleState);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}
    >
      <section className="grid gap-3 rounded border border-zinc-200 bg-white p-4 md:grid-cols-4">
        <label className={label}>Статус
          <select name="status" defaultValue={initial.status} className={input}>
            <option value="draft">Черновик</option><option value="active">Опубликована</option><option value="archived">Архив</option>
          </select>
        </label>
        <label className={label}>Дата публикации<input type="date" name="publishedAt" defaultValue={initial.publishedAt} className={input} /></label>
        <label className={`${label} md:col-span-2`}>Обложка (ссылка на картинку)<input name="coverUrl" defaultValue={initial.coverUrl} className={input} /></label>
        <label className={`${label} md:col-span-4`}>Товары в статье (SKU через пробел или с новой строки)
          <textarea name="skus" defaultValue={initial.skus} rows={2} className={`${input} font-mono`} />
        </label>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        {(["ru", "pl"] as const).map((l) => (
          <section key={l} className="space-y-3 rounded border border-zinc-200 bg-white p-4">
            <h2 className="text-sm font-semibold">{l === "ru" ? "Русский" : "Polski"} <span className="font-normal text-zinc-400">(пустой язык не публикуется)</span></h2>
            <label className={label}>Заголовок<input name={`title_${l}`} defaultValue={initial[l].title} className={input} /></label>
            <label className={label}>Адрес (slug)<input name={`slug_${l}`} defaultValue={initial[l].slug} placeholder="из заголовка" className={`${input} font-mono`} /></label>
            <label className={label}>Анонс<textarea name={`excerpt_${l}`} defaultValue={initial[l].excerpt} rows={2} className={input} /></label>
            <label className={label}>Текст (Markdown: ## заголовок, **жирный**, - список, [ссылка](/pl/p/...))
              <textarea name={`body_${l}`} defaultValue={initial[l].body} rows={14} className={`${input} font-mono`} />
            </label>
            <label className={label}>SEO title<input name={`seoTitle_${l}`} defaultValue={initial[l].seoTitle} maxLength={70} className={input} /></label>
            <label className={label}>SEO description<textarea name={`seoDesc_${l}`} defaultValue={initial[l].seoDesc} maxLength={170} rows={2} className={input} /></label>
          </section>
        ))}
      </div>
      <div className="sticky bottom-0 space-y-2 border-t border-zinc-200 bg-zinc-50/95 py-3">
        {state.errors.length > 0 && <ul className="list-disc rounded border border-red-200 bg-red-50 p-3 pl-8 text-sm text-red-800">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        <div className="flex items-center gap-4">
          <button disabled={pending} className="rounded bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50">{pending ? "Сохраняю…" : initial.id ? "Сохранить" : "Создать"}</button>
          {state.message && <span className={state.ok ? "text-sm text-green-700" : "text-sm text-red-700"}>{state.message}</span>}
        </div>
      </div>
    </form>
  );
}
