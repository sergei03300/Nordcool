"use client";

import { useEffect, useState } from "react";
import type { ShopLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { loadCart, loadSuggestions } from "@/lib/shop/actions";
import type { ProductCard } from "@/lib/shop/catalog";
import { ProductGrid } from "./product-card";

const RECENT_KEY = "nordcool-recent-v1";
const RECENT_MAX = 12;

function readRecent(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((n) => Number.isInteger(n)).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

function Strip({ title, items, locale, t, testId }: { title: string; items: ProductCard[]; locale: ShopLocale; t: Dictionary; testId: string }) {
  if (!items.length) return null;
  return (
    <section className="space-y-3" data-testid={testId}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <ProductGrid items={items} locale={locale} t={t} />
    </section>
  );
}

/** Remembers the current product (if any) and shows other recently viewed products. Stored only in this browser. */
export function RecentlyViewed({ locale, t, currentId }: { locale: ShopLocale; t: Dictionary; currentId?: number }) {
  const [items, setItems] = useState<ProductCard[]>([]);
  useEffect(() => {
    const ids = readRecent();
    if (currentId) {
      try { localStorage.setItem(RECENT_KEY, JSON.stringify([currentId, ...ids.filter((x) => x !== currentId)].slice(0, RECENT_MAX))); } catch {}
    }
    const show = ids.filter((x) => x !== currentId).slice(0, 4);
    if (!show.length) return;
    let alive = true;
    loadCart(locale, show).then((cards) => {
      if (alive) setItems(show.map((id) => cards.find((c) => c.id === id)).filter((c): c is ProductCard => Boolean(c)));
    });
    return () => { alive = false; };
  }, [currentId, locale]);
  return <Strip title={t.cart.recent} items={items} locale={locale} t={t} testId="recently-viewed" />;
}

/** Accessories and kit parts for the products in the cart. */
export function CartSuggestions({ locale, t, ids }: { locale: ShopLocale; t: Dictionary; ids: number[] }) {
  const [items, setItems] = useState<ProductCard[]>([]);
  const key = [...ids].sort((a, b) => a - b).join(",");
  useEffect(() => {
    if (!key) return;
    let alive = true;
    loadSuggestions(locale, key.split(",").map(Number)).then((cards) => { if (alive) setItems(cards); });
    return () => { alive = false; };
  }, [key, locale]);
  return <Strip title={t.cart.suggestions} items={key ? items : []} locale={locale} t={t} testId="cart-suggestions" />;
}
