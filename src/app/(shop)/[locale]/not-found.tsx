import Link from "next/link";
import { SITE_NAME } from "@/lib/site";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-2xl font-semibold">404</h1>
      <p className="mt-2 text-zinc-500">Nie znaleziono strony · Страница не найдена</p>
      <Link href="/" className="mt-6 inline-block text-brand-600 underline">{SITE_NAME}</Link>
    </div>
  );
}
