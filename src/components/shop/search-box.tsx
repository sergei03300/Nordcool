"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { ShopLocale } from "@/i18n/config";
import { formatPln } from "@/lib/shop/format";

type Item = { sku: string; name: string; href: string; price: string; oem: string | null; inStock: boolean; image: string | null };

/** Header search with suggestions (ARIA combobox). Without JavaScript it is a plain GET form to the search page. */
export function SearchBox({ locale, placeholder, label, button, allResults }: { locale: ShopLocale; placeholder: string; label: string; button: string; allResults: string }) {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/suggest?locale=${locale}&q=${encodeURIComponent(query)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d: { items: Item[] }) => { setItems(d.items); setActive(-1); })
        .catch(() => {});
    }, 200);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [q, locale]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const shown = open && q.trim().length >= 2 && items.length > 0;
  return (
    <form ref={box} action={`/${locale}/search`} role="search" className="relative order-last flex w-full md:order-none md:w-auto md:flex-1"
      onSubmit={(e) => {
        if (shown && active >= 0) { e.preventDefault(); setOpen(false); router.push(items[active].href); }
      }}>
      <input
        name="q"
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!shown) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % items.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
          else if (e.key === "Escape") setOpen(false);
        }}
        placeholder={placeholder}
        aria-label={label}
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        className="w-full rounded-l-md border-0 bg-white px-3 py-2 text-sm text-zinc-900 outline-none"
      />
      <button className="rounded-r-md bg-brand-600 px-4 text-sm font-medium hover:bg-brand-700">{button}</button>
      {shown && (
        <ul id={listId} role="listbox" aria-label={label} data-testid="search-suggestions"
          className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-md border border-zinc-200 bg-white text-zinc-900 shadow-lg">
          {items.map((it, i) => (
            <li key={it.href} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
              <a href={it.href} onClick={(e) => { e.preventDefault(); setOpen(false); router.push(it.href); }}
                className={`flex items-center gap-3 px-3 py-2 text-sm ${i === active ? "bg-brand-50" : "hover:bg-zinc-50"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {it.image ? <img src={it.image} alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded object-cover" /> : <span className="h-9 w-9 shrink-0 rounded bg-zinc-100" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{it.name}</span>
                  <span className="block truncate text-xs text-zinc-500">{it.sku}{it.oem && ` · OEM ${it.oem}`}</span>
                </span>
                <span className="shrink-0 font-medium">{formatPln(locale, it.price)}</span>
              </a>
            </li>
          ))}
          <li role="presentation" className="border-t border-zinc-100">
            <a href={`/${locale}/search?q=${encodeURIComponent(q.trim())}`} className="block px-3 py-2 text-sm text-brand-700 hover:bg-zinc-50">{allResults}</a>
          </li>
        </ul>
      )}
    </form>
  );
}
