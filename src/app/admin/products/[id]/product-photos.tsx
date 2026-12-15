"use client";

import { useRef, useState, useTransition } from "react";
import { addProductImageUrl, moveProductImage, removeProductImage, uploadProductImage, type PhotoResult } from "../../photo-actions";

const MAX_MB = 10;
const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

export function ProductPhotos({ id, images, max }: { id: number; images: string[]; max: number }) {
  const [log, setLog] = useState<PhotoResult[]>([]);
  const [progress, setProgress] = useState("");
  const [url, setUrl] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  function run(task: () => Promise<PhotoResult | PhotoResult[]>) {
    startTransition(async () => {
      const r = await task();
      setLog(Array.isArray(r) ? r : [r]);
    });
  }

  function upload(files: File[]) {
    if (files.length === 0) return;
    run(async () => {
      const results: PhotoResult[] = [];
      for (const [i, file] of files.entries()) {
        setProgress(`Загрузка ${i + 1} из ${files.length}: ${file.name}`);
        if (file.size > MAX_MB * 1024 * 1024) {
          results.push({ ok: false, message: `${file.name}: файл больше ${MAX_MB} МБ` });
          continue;
        }
        const fd = new FormData();
        fd.set("file", file);
        try {
          results.push(await uploadProductImage(id, fd));
        } catch {
          results.push({ ok: false, message: `${file.name}: ошибка загрузки` });
        }
      }
      setProgress("");
      if (fileRef.current) fileRef.current.value = "";
      return results;
    });
  }

  const btn = "rounded border border-zinc-300 bg-white px-2 py-0.5 text-xs hover:bg-zinc-100 disabled:opacity-40";

  return (
    <section className="space-y-3 rounded border border-zinc-200 bg-white p-4" data-testid="product-photos">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Фото ({images.length} из {max})</h2>
        <span className="text-xs text-zinc-400">Первое фото главное: оно в каталоге и в карточке. Сохраняется сразу, без кнопки «Сохранить».</span>
      </div>

      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {images.map((src, i) => (
            <li key={src} className={`space-y-1 rounded border p-1.5 ${i === 0 ? "border-brand-600" : "border-zinc-200"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Фото ${i + 1}`} className="aspect-square w-full rounded bg-zinc-50 object-contain" />
              <div className="flex items-center justify-between gap-1">
                {i === 0 ? <span className="text-xs font-medium text-brand-700">Главное</span>
                  : <button type="button" className={btn} disabled={pending} onClick={() => run(() => moveProductImage(id, src, 0))}>Главное</button>}
                <span className="flex gap-1">
                  <button type="button" className={btn} disabled={pending || i === 0} aria-label="Левее" onClick={() => run(() => moveProductImage(id, src, i - 1))}>←</button>
                  <button type="button" className={btn} disabled={pending || i === images.length - 1} aria-label="Правее" onClick={() => run(() => moveProductImage(id, src, i + 1))}>→</button>
                  <button type="button" className={`${btn} text-red-700`} disabled={pending} aria-label="Удалить фото"
                    onClick={() => { if (confirm("Удалить это фото?")) run(() => removeProductImage(id, src)); }}>✕</button>
                </span>
              </div>
              {!src.startsWith("/media/") && <div className="truncate text-[10px] text-zinc-400" title={src}>внешняя ссылка</div>}
            </li>
          ))}
        </ul>
      )}

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); upload(Array.from(e.dataTransfer.files)); }}
        className={`flex flex-wrap items-center gap-3 rounded border-2 border-dashed p-4 text-sm ${dragOver ? "border-brand-600 bg-brand-50" : "border-zinc-300"}`}
      >
        <label className="cursor-pointer rounded bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700">
          Выбрать файлы
          <input ref={fileRef} type="file" name="photos" accept={ACCEPT} multiple className="sr-only" disabled={pending || images.length >= max}
            onChange={(e) => upload(Array.from(e.target.files ?? []))} />
        </label>
        <span className="text-zinc-500">или перетащите сюда. JPG, PNG, WebP, GIF до {MAX_MB} МБ. Фото уменьшаются до 1600 px и сохраняются в WebP.</span>
      </div>

      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        run(async () => { const r = await addProductImageUrl(id, url); if (r.ok) setUrl(""); return r; });
      }}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="или ссылка https://…" className="w-full rounded border border-zinc-300 px-2 py-1.5 font-mono text-sm" />
        <button type="submit" className={btn} disabled={pending || !url.trim()}>Добавить ссылку</button>
      </form>

      {(progress || log.length > 0) && (
        <ul className="space-y-0.5 text-xs" aria-live="polite">
          {progress && <li className="text-zinc-500">{progress}</li>}
          {log.map((r, i) => <li key={i} className={r.ok ? "text-emerald-700" : "text-red-700"}>{r.message}</li>)}
        </ul>
      )}
    </section>
  );
}
