import Link from "next/link";
import type { ShopLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { displayValue, toggleSpec } from "@/lib/attributes";
import type { Facet } from "@/lib/shop/catalog";

/** Characteristic filters as links (works without JavaScript). */
export function SpecFilters({ facets, specs, locale, t, href }: {
  facets: Facet[];
  specs: Record<string, string[]>;
  locale: ShopLocale;
  t: Dictionary;
  href: (specs: Record<string, string[]>) => string;
}) {
  if (facets.length === 0) return null;
  return (
    <div className="space-y-4" data-testid="spec-filters">
      <div>
        <div className="font-semibold">{t.product.specs}</div>
        {Object.keys(specs).length > 0 && <Link href={href({})} className="text-xs text-brand-700 underline">{t.catalog.resetFilters}</Link>}
      </div>
      {facets.map((f) => (
        <div key={f.code} role="group" aria-label={f.name}>
          <div className="mb-1 text-zinc-500">{f.name}</div>
          <ul className="space-y-1">
            {f.values.map((v) => (
              <li key={v.value}>
                <Link
                  href={href(toggleSpec(specs, f.code, v.value))}
                  rel="nofollow"
                  aria-current={v.selected || undefined}
                  aria-disabled={(v.count === 0 && !v.selected) || undefined}
                  className={`flex items-center gap-2 ${v.count === 0 && !v.selected ? "pointer-events-none text-zinc-500 line-through" : v.selected ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}`}
                >
                  <span className={`inline-block h-3.5 w-3.5 shrink-0 rounded-sm border ${v.selected ? "border-brand-600 bg-brand-600" : "border-zinc-400"}`} aria-hidden />
                  {displayValue(v.value, f.unit, locale)} <span className="text-zinc-500">({v.count})</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
