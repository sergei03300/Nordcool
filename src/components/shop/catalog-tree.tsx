// Building blocks of the catalog tree pages: breadcrumbs, part-number search, series cards, node tiles, part list.
import Link from "next/link";
import type { ShopLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { Pager } from "@/components/shop/pager";
import { ProductGrid } from "@/components/shop/product-card";
import { SpecFilters } from "@/components/shop/spec-filters";
import { listFacets, listProducts, type ListFilter } from "@/lib/shop/catalog";
import type { SeriesSummary, TreeNode } from "@/lib/shop/tree";
import { breadcrumbList, ldJson } from "@/lib/seo/structured";
import { SITE_URL } from "@/lib/site";
import { appendSpecParams } from "@/lib/attributes";

/** Address in the catalog tree: /pl/thermo-king/trailer/slxi/slxi-300/compressor. */
export const treeHref = (locale: ShopLocale, ...segments: (string | undefined | null)[]) =>
  `/${[locale, ...segments.filter(Boolean)].join("/")}`;

/** A tree page address with its list parameters: node filter (series pages), characteristic filters and page. */
export function withQuery(base: string, p: { node?: string; page?: number; specs?: Record<string, string[]> }) {
  const q = new URLSearchParams();
  if (p.node) q.set("node", p.node);
  appendSpecParams(q, p.specs ?? {});
  if (p.page && p.page > 1) q.set("page", String(p.page));
  const s = q.toString();
  return `${base}${s ? `?${s}` : ""}`;
}

/** Filtered and paged lists are not indexed; their canonical is the plain page. */
export function isFilteredList(sp: Record<string, string | string[] | undefined>) {
  return Object.keys(sp).some((k) => k === "node" || k.startsWith("spec_") || (k === "page" && Number(sp[k]) > 1));
}

/** Visible breadcrumbs plus BreadcrumbList structured data. The last crumb is the current page. */
export function Crumbs({ crumbs }: { crumbs: [string, string][] }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbList(SITE_URL, crumbs)) }} />
      <nav aria-label="breadcrumbs" className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-zinc-500">
        {crumbs.map(([name, href], i) => (
          <span key={href} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>/</span>}
            {i < crumbs.length - 1
              ? <Link href={href} className="hover:text-brand-700">{name}</Link>
              : <span className="text-zinc-700" aria-current="page">{name}</span>}
          </span>
        ))}
      </nav>
    </>
  );
}

/** Part-number search (OEM and interchange numbers) shown at the top of every catalog page. */
export function NumberSearch({ locale, t, dark = false }: { locale: ShopLocale; t: Dictionary; dark?: boolean }) {
  return (
    <form action={`/${locale}/search`} role="search" aria-label={t.tree.numberSearch} data-testid="number-search"
      className={dark ? "" : "rounded-lg border border-brand-100 bg-brand-50 p-3 md:p-4"}>
      <label htmlFor={`number-q-${dark ? "d" : "l"}`} className={`mb-1.5 block text-sm font-semibold ${dark ? "text-white" : "text-brand-900"}`}>{t.tree.numberSearch}</label>
      <div className="flex max-w-2xl">
        <input id={`number-q-${dark ? "d" : "l"}`} name="q" required placeholder={t.tree.numberPlaceholder} autoComplete="off" spellCheck={false}
          className="w-full min-w-0 rounded-l-md border border-zinc-300 bg-white px-3 py-2.5 font-mono text-sm text-zinc-900 outline-none focus:border-brand-600" />
        <button className={`shrink-0 rounded-r-md px-4 text-sm font-medium ${dark ? "bg-white text-brand-700 hover:bg-brand-50" : "bg-brand-700 text-white hover:bg-brand-900"}`}>{t.search.button}</button>
      </div>
      <p className={`mt-1.5 text-xs ${dark ? "text-white/60" : "text-zinc-500"}`}>{t.tree.numberHint}</p>
    </form>
  );
}

/** Series of a make with their models; grouped by unit type unless `grouped` is false. */
export function SeriesCards({ series, locale, makeSlug, t, grouped = true }: {
  series: SeriesSummary[]; locale: ShopLocale; makeSlug: string; t: Dictionary; grouped?: boolean;
}) {
  const types = [...new Map(series.map((s) => [s.typeSlug, s.typeName])).entries()];
  const cards = (list: SeriesSummary[]) => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((s) => (
        <div key={s.id} className="rounded-lg border border-zinc-200 p-4" data-testid="series-card">
          <Link href={treeHref(locale, makeSlug, s.typeSlug, s.slug)} className="flex items-baseline justify-between gap-2 hover:text-brand-700">
            <span className="text-lg font-semibold">{s.name}</span>
            <span className="text-xs text-zinc-500">{s.count} {t.tree.parts}</span>
          </Link>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {s.models.map((m) => (
              <Link key={m.id} href={treeHref(locale, makeSlug, s.typeSlug, s.slug, m.slug)}
                className={`rounded-full border px-2.5 py-1 text-xs hover:border-brand-600 hover:text-brand-700 ${m.count ? "border-zinc-300" : "border-zinc-200 text-zinc-500"}`}>
                {m.name}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
  if (!grouped) return cards(series);
  return (
    <div className="space-y-8">
      {types.map(([slug, name]) => (
        <section key={slug}>
          <h2 className="mb-3 text-lg font-semibold">
            <Link href={treeHref(locale, makeSlug, slug)} className="hover:text-brand-700">{name}</Link>
          </h2>
          {cards(series.filter((s) => s.typeSlug === slug))}
        </section>
      ))}
    </div>
  );
}

/** Assembly nodes with part counts. Empty nodes are hidden; a parent lists its children under it. */
export function NodeTiles({ nodes, href, current, allHref, t }: {
  nodes: TreeNode[]; href: (slug: string) => string; current?: string; allHref: string; t: Dictionary;
}) {
  const visible = nodes.filter((n) => n.count > 0);
  if (!visible.length) return null;
  const active = (slug: string) => slug === current;
  const tile = "rounded-lg border p-3 text-sm";
  return (
    <section aria-label={t.tree.nodes}>
      <h2 className="mb-2 text-sm font-semibold text-zinc-500">{t.tree.chooseNode}</h2>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-5">
        <Link href={allHref} className={`${tile} ${!current ? "border-brand-600 bg-brand-50 text-brand-700" : "border-zinc-200 hover:border-brand-600"}`}>
          <div className="font-medium">{t.tree.allParts}</div>
        </Link>
        {visible.map((n) => {
          const open = active(n.slug) || n.children.some((c) => active(c.slug));
          return (
            <div key={n.id} className={`${tile} ${open ? "border-brand-600 bg-brand-50" : "border-zinc-200 hover:border-brand-600"}`} data-testid="node-tile">
              <Link href={href(n.slug)} className={`block ${active(n.slug) ? "text-brand-700" : "hover:text-brand-700"}`}>
                <div className="font-medium">{n.name}</div>
                <div className="text-xs text-zinc-500">{n.count} {t.tree.parts}</div>
              </Link>
              {n.children.some((c) => c.count > 0) && (
                <ul className="mt-1.5 space-y-0.5 text-xs">
                  {n.children.filter((c) => c.count > 0).map((c) => (
                    <li key={c.id}>
                      <Link href={href(c.slug)} className={active(c.slug) ? "font-medium text-brand-700" : "text-zinc-600 hover:text-brand-700"}>
                        {c.name} <span className="text-zinc-400">{c.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Parts of a tree page: characteristic filters, grid and pages. */
export async function PartsList({ locale, t, filter, page, specs, href, empty }: {
  locale: ShopLocale; t: Dictionary; filter: Omit<ListFilter, "page" | "specs">; page: number;
  specs: Record<string, string[]>; href: (p: { page?: number; specs?: Record<string, string[]> }) => string; empty?: string;
}) {
  const [list, facets] = await Promise.all([
    listProducts(locale, { ...filter, specs, page }),
    listFacets(locale, { ...filter, specs }),
  ]);
  return (
    <div className={facets.length ? "grid gap-6 md:grid-cols-[220px_1fr]" : ""}>
      {facets.length > 0 && (
        <aside className="order-last text-sm md:order-none">
          <SpecFilters facets={facets} specs={specs} locale={locale} t={t} href={(next) => href({ specs: next })} />
        </aside>
      )}
      <div className="space-y-5">
        <p className="text-sm text-zinc-500" data-testid="parts-total">{list.total} {t.catalog.products}</p>
        {list.items.length ? <ProductGrid items={list.items} locale={locale} t={t} /> : (
          <p className="rounded-lg bg-zinc-50 p-4 text-zinc-600">
            {empty ?? t.tree.soon} <Link href={`/${locale}/contact`} className="text-brand-700 underline">{t.footer.contact}</Link>
          </p>
        )}
        <Pager page={list.page} pages={list.pages} href={(p) => href({ page: p, specs })} t={t} />
      </div>
    </div>
  );
}
