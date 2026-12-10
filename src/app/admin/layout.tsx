import Link from "next/link";
import "../globals.css";

export const metadata = { title: "Nordcool — админка", robots: { index: false, follow: false } };

// Admin pages read the database on every request; skip instant-navigation validation here.
export const instant = false;

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="ru" className="h-full antialiased">
      <body className="min-h-full font-sans">
    <div className="min-h-full bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3">
          <Link href="/admin" className="font-semibold">Nordcool · админка</Link>
          <nav className="flex gap-4 text-sm text-zinc-600">
            <Link href="/admin/overview" className="hover:text-zinc-900">Сводка</Link>
            <Link href="/admin" className="hover:text-zinc-900">Товары</Link>
            <Link href="/admin/categories" className="hover:text-zinc-900">Категории</Link>
            <Link href="/admin/assemblies" className="hover:text-zinc-900">Узлы</Link>
            <Link href="/admin/attributes" className="hover:text-zinc-900">Характеристики</Link>
            <Link href="/admin/models" className="hover:text-zinc-900">Модели техники</Link>
            <Link href="/admin/articles" className="hover:text-zinc-900">Статьи</Link>
            <Link href="/admin/orders" className="hover:text-zinc-900">Заказы</Link>
            <Link href="/admin/customers" className="hover:text-zinc-900">Покупатели</Link>
            <Link href="/admin/mail" className="hover:text-zinc-900">Письма</Link>
            <Link href="/ru" className="hover:text-zinc-900">Магазин ↗</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
      </body>
    </html>
  );
}
