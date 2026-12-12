import { SITE_NAME } from "@/lib/site";
import Link from "next/link";
import { adminLogout } from "../admin-login/actions";
import "../globals.css";

export const metadata = { title: `${SITE_NAME} — админка`, robots: { index: false, follow: false } };

// Admin pages read the database on every request; skip instant-navigation validation here.
export const instant = false;

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="ru" className="h-full antialiased">
      <body className="min-h-full font-sans">
    <div className="min-h-full bg-zinc-50 text-zinc-900 print:bg-white">
      <header className="border-b border-zinc-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/admin" className="font-semibold">{SITE_NAME} · админка</Link>
          <nav aria-label="Разделы админки" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-600">
            <Link href="/admin/overview" className="hover:text-zinc-900">Сводка</Link>
            <Link href="/admin" className="hover:text-zinc-900">Товары</Link>
            <Link href="/admin/categories" className="hover:text-zinc-900">Категории</Link>
            <Link href="/admin/assemblies" className="hover:text-zinc-900">Узлы</Link>
            <Link href="/admin/attributes" className="hover:text-zinc-900">Характеристики</Link>
            <Link href="/admin/models" className="hover:text-zinc-900">Модели техники</Link>
            <Link href="/admin/articles" className="hover:text-zinc-900">Статьи</Link>
            <Link href="/admin/orders" className="hover:text-zinc-900">Заказы</Link>
            <Link href="/admin/customers" className="hover:text-zinc-900">Покупатели</Link>
            <Link href="/admin/messages" className="hover:text-zinc-900">Сообщения</Link>
            <Link href="/admin/mail" className="hover:text-zinc-900">Письма</Link>
            <Link href="/admin/settings" className="hover:text-zinc-900">Настройки</Link>
            <Link href="/ru" className="hover:text-zinc-900">Магазин ↗</Link>
          </nav>
          <form action={adminLogout} className="ml-auto"><button className="text-sm text-zinc-500 hover:text-zinc-900">Выйти</button></form>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
      </body>
    </html>
  );
}
