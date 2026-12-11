"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";

const TEXT = {
  pl: { title: "Coś poszło nie tak", text: "Strona chwilowo nie działa. Spróbuj ponownie za chwilę.", retry: "Spróbuj ponownie", home: "Strona główna", code: "Kod błędu" },
  ru: { title: "Что-то пошло не так", text: "Страница временно не работает. Попробуйте ещё раз через минуту.", retry: "Попробовать снова", home: "На главную", code: "Код ошибки" },
};

export default function ShopError({ error, retry }: { error: unknown; retry: () => void }) {
  const { locale } = useParams<{ locale: string }>();
  const t = locale === "ru" ? TEXT.ru : TEXT.pl;
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="py-20 text-center" role="alert">
      <h1 className="text-2xl font-semibold">{t.title}</h1>
      <p className="mt-2 text-zinc-600">{t.text}</p>
      <div className="mt-6 flex justify-center gap-4">
        <button type="button" onClick={() => retry()} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">{t.retry}</button>
        <Link href={`/${locale === "ru" ? "ru" : "pl"}`} className="px-4 py-2 text-sm text-brand-700 underline">{t.home}</Link>
      </div>
      {digest && <p className="mt-6 text-xs text-zinc-400">{t.code}: {digest}</p>}
    </div>
  );
}
