"use client";

import { useRouter } from "next/navigation";
import { useCart } from "./cart-context";

/** Puts the products of an old order back into the cart (current prices apply; removed products are skipped by the cart). */
export function ReorderButton({ lines, label, cartHref }: { lines: { id: number; qty: number }[]; label: string; cartHref: string }) {
  const { add } = useCart();
  const router = useRouter();
  if (!lines.length) return null;
  return (
    <button type="button" data-testid="reorder"
      onClick={() => { for (const l of lines) add(l.id, l.qty); router.push(cartHref); }}
      className="rounded-md border border-brand-600 px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50">
      {label}
    </button>
  );
}
