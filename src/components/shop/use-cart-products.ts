"use client";

import { useEffect, useState } from "react";
import type { ProductCard } from "@/lib/shop/catalog";
import { loadCart } from "@/lib/shop/actions";
import { useCart } from "./cart-context";

/** Fresh product data (price, name, availability) for the ids in the cart. */
export function useCartProducts(locale: string) {
  const { lines, ready } = useCart();
  const [products, setProducts] = useState<ProductCard[] | null>(null);
  const key = lines.map((l) => l.id).sort((a, b) => a - b).join(",");
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    loadCart(locale, key ? key.split(",").map(Number) : []).then((p) => { if (alive) setProducts(p); });
    return () => { alive = false; };
  }, [key, locale, ready]);
  return { lines, products, loading: !ready || products === null };
}
