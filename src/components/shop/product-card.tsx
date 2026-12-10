import Link from "next/link";
import type { ShopLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ProductCard as Card } from "@/lib/shop/catalog";
import { formatPln } from "@/lib/shop/format";
import { AddToCart } from "./cart-widgets";

export function PartImage({ src, alt, className = "" }: { src: string | null; alt: string; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={`object-contain ${className}`} />;
  }
  return (
    <div className={`flex items-center justify-center bg-zinc-100 text-zinc-300 ${className}`} aria-hidden>
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" /></svg>
    </div>
  );
}

export function ProductCardView({ p, locale, t }: { p: Card; locale: ShopLocale; t: Dictionary }) {
  const href = `/${locale}/p/${p.slug}`;
  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-zinc-200 bg-white p-3 transition hover:border-brand-600 hover:shadow-sm">
      <Link href={href} className="block">
        <PartImage src={p.image} alt="" className="mb-3 aspect-[4/3] w-full rounded" />
        <div className="line-clamp-2 min-h-10 text-sm font-medium text-zinc-900">{p.name}</div>
      </Link>
      <div className="mt-1 font-mono text-xs text-zinc-500">{p.oem ? `OEM ${p.oem}` : p.sku}</div>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-3">
        <div>
          <div className="text-lg font-semibold">{formatPln(locale, p.priceGrossPln)}</div>
          <div className={`text-xs ${p.stockQty > 0 ? "text-emerald-700" : "text-amber-700"}`}>
            {p.stockQty > 0 ? t.catalog.inStock : t.catalog.outOfStock}
          </div>
        </div>
        <AddToCart id={p.id} label={t.product.addToCart} addedLabel={t.product.added} compact />
      </div>
    </div>
  );
}

export function ProductGrid({ items, locale, t }: { items: Card[]; locale: ShopLocale; t: Dictionary }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {items.map((p) => <ProductCardView key={p.id} p={p} locale={locale} t={t} />)}
    </div>
  );
}
