"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";

export interface CartLine { id: number; qty: number }
interface CartApi {
  lines: CartLine[];
  ready: boolean;
  count: number;
  add: (id: number, qty?: number) => void;
  setQty: (id: number, qty: number) => void;
  remove: (id: number) => void;
  clear: () => void;
}

const KEY = "nordcool-cart-v1";
const CartContext = createContext<CartApi | null>(null);

function read(): CartLine[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((l) => Number.isInteger(l?.id) && Number.isInteger(l?.qty) && l.qty > 0) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Load the saved cart after hydration; the server render always starts empty.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLines(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) setLines(read()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const save = useCallback((update: (prev: CartLine[]) => CartLine[]) => {
    setLines((prev) => {
      const next = update(prev).filter((l) => l.qty > 0);
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const api = useMemo<CartApi>(() => ({
    lines,
    ready,
    count: lines.reduce((s, l) => s + l.qty, 0),
    add: (id, qty = 1) => save((prev) => prev.some((l) => l.id === id)
      ? prev.map((l) => (l.id === id ? { ...l, qty: Math.min(999, l.qty + qty) } : l))
      : [...prev, { id, qty }]),
    setQty: (id, qty) => save((prev) => prev.map((l) => (l.id === id ? { ...l, qty: Math.max(0, Math.min(999, qty)) } : l))),
    remove: (id) => save((prev) => prev.filter((l) => l.id !== id)),
    clear: () => save(() => []),
  }), [lines, ready, save]);

  return <CartContext value={api}>{children}</CartContext>;
}

export function useCart(): CartApi {
  const c = use(CartContext);
  if (!c) throw new Error("useCart must be used inside CartProvider");
  return c;
}
