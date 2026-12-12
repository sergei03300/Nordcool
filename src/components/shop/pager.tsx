import Link from "next/link";
import type { Dictionary } from "@/i18n/dictionaries";

export function Pager({ page, pages, href, t }: { page: number; pages: number; href: (p: number) => string; t: Dictionary }) {
  if (pages <= 1) return null;
  return (
    <nav className="flex items-center justify-center gap-4 py-6 text-sm">
      {page > 1 ? <Link href={href(page - 1)} className="rounded border px-3 py-1.5 hover:bg-zinc-50">← {t.catalog.prev}</Link> : <span />}
      <span className="text-zinc-500">{t.catalog.page} {page} {t.catalog.of} {pages}</span>
      {page < pages ? <Link href={href(page + 1)} className="rounded border px-3 py-1.5 hover:bg-zinc-50">{t.catalog.next} →</Link> : <span />}
    </nav>
  );
}
