"use client";

import { useEffect } from "react";

export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  const message = error instanceof Error ? error.message : String(error);
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="rounded border border-red-200 bg-red-50 p-6 text-sm" role="alert">
      <h1 className="text-lg font-semibold text-red-900">Ошибка на странице админки</h1>
      <p className="mt-2 text-red-800">{message}</p>
      {digest && <p className="mt-1 text-xs text-red-700">Код для поиска в логах сервера: {digest}</p>}
      <button type="button" onClick={() => retry()} className="mt-4 rounded bg-zinc-900 px-3 py-1.5 text-white">Попробовать снова</button>
    </div>
  );
}
