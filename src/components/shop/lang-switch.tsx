"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { SHOP_LOCALES } from "@/i18n/config";

// Swaps the locale prefix. Product slugs differ per language; the product page redirects to the right one.
export function LangSwitch({ current }: { current: string }) {
  const path = usePathname();
  const search = useSearchParams().toString();
  return (
    <div className="flex gap-1 text-xs">
      {SHOP_LOCALES.map((l) => (
        <Link
          key={l}
          href={`${path.replace(/^\/[a-z]{2}(?=\/|$)/, `/${l}`)}${search ? `?${search}` : ""}`}
          className={`rounded px-2 py-1 uppercase ${l === current ? "bg-white text-brand-700" : "text-white/80 hover:bg-white/10"}`}
          hrefLang={l}
        >
          {l}
        </Link>
      ))}
    </div>
  );
}
