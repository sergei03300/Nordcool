"use client";

import Link from "next/link";
import { useCart } from "@/components/shop/cart-context";
import { PartImage } from "@/components/shop/product-card";
import { useCartProducts } from "@/components/shop/use-cart-products";
import { CartSuggestions } from "@/components/shop/product-strips";
import type { ShopLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { groszToPln, plnToGrosz } from "@/lib/pricing";
import { formatPln } from "@/lib/shop/format";

export function CartView({ locale, t }: { locale: ShopLocale; t: Dictionary }) {
  const { setQty, remove } = useCart();
  const { lines, products, loading } = useCartProducts(locale);
  if (loading) return <div className="h-40 animate-pulse rounded-lg bg-zinc-100" />;
  if (!lines.length) {
    return (
      <div className="py-12 text-center">
        <p className="text-zinc-500">{t.cart.empty}</p>
        <Link href={`/${locale}/c`} className="mt-4 inline-block rounded-md bg-brand-600 px-5 py-2.5 text-white">{t.cart.toCatalog}</Link>
      </div>
    );
  }
  const byId = new Map(products!.map((p) => [p.id, p]));
  const total = lines.reduce((s, l) => s + (byId.has(l.id) ? plnToGrosz(byId.get(l.id)!.priceGrossPln) * l.qty : 0), 0);

  return (
    <div className="space-y-10">
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200">
        {lines.map((l) => {
          const p = byId.get(l.id);
          return (
            <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:flex-nowrap">
              <PartImage src={p?.image ?? null} alt={p?.name ?? ""} className="h-16 w-16 shrink-0 rounded" />
              <div className="min-w-0 flex-1 basis-[calc(100%-5rem)] sm:basis-auto">
                {p ? <Link href={`/${locale}/p/${p.slug}`} className="font-medium hover:text-brand-700">{p.name}</Link> : <span className="text-red-700">{t.cart.unavailable}</span>}
                {p && <div className="font-mono text-xs text-zinc-500">{p.sku}</div>}
              </div>
              {p && (
                <input
                  type="number" min={1} max={999} value={l.qty} aria-label={t.cart.qty}
                  onChange={(e) => setQty(l.id, Math.max(1, Number(e.target.value) || 1))}
                  className="ml-20 w-16 rounded border border-zinc-300 px-2 py-1 text-right sm:ml-0"
                />
              )}
              <div className="flex-1 text-right font-medium sm:w-28 sm:flex-none">{p ? formatPln(locale, groszToPln(plnToGrosz(p.priceGrossPln) * l.qty)) : "—"}</div>
              <button onClick={() => remove(l.id)} className="text-sm text-zinc-500 hover:text-red-700" aria-label={t.cart.remove}>✕</button>
            </li>
          );
        })}
      </ul>
      <aside className="h-fit space-y-4 rounded-lg bg-zinc-50 p-5">
        <div className="flex justify-between text-lg font-semibold">
          <span>{t.cart.total}</span><span>{formatPln(locale, groszToPln(total))}</span>
        </div>
        <Link href={`/${locale}/checkout`} className="block rounded-md bg-brand-600 py-3 text-center font-medium text-white hover:bg-brand-700">{t.cart.checkout}</Link>
      </aside>
    </div>
    <CartSuggestions locale={locale} t={t} ids={lines.map((l) => l.id)} />
    </div>
  );
}
