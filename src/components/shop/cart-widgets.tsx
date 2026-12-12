"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "./cart-context";
import { track } from "@/lib/analytics";

export function CartBadge({ href, label }: { href: string; label: string }) {
  const { count } = useCart();
  return (
    <Link href={href} className="relative inline-flex items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-white hover:bg-white/10 sm:px-3">
      <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" /></svg>
      <span className="sr-only lg:not-sr-only">{label}</span>
      {count > 0 && <span className="rounded-full bg-white px-1.5 text-xs font-bold text-brand-700">{count}</span>}
    </Link>
  );
}

export function AddToCart({ id, label, addedLabel, compact = false }: { id: number; label: string; addedLabel: string; compact?: boolean }) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => { add(id); track("Add to cart"); setDone(true); setTimeout(() => setDone(false), 1500); }}
      className={`${compact ? "px-3 py-1.5 text-sm" : "px-6 py-3"} rounded-md bg-brand-600 font-medium text-white hover:bg-brand-700`}
    >
      {done ? `✓ ${addedLabel}` : label}
    </button>
  );
}
