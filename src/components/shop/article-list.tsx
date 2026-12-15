import Link from "next/link";
import type { ShopLocale } from "@/i18n/config";
import type { ArticleCard } from "@/lib/articles";

export function ArticleList({ items, locale, readMore }: { items: ArticleCard[]; locale: ShopLocale; readMore: string }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {items.map((a) => (
        <Link key={a.id} href={`/${locale}/blog/${a.slug}`} className="flex flex-col overflow-hidden rounded-lg border border-zinc-200 hover:border-brand-600">
          {a.coverUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={a.coverUrl} alt="" className="aspect-[16/9] w-full object-cover" />
            : <div className="aspect-[16/9] w-full bg-gradient-to-br from-brand-100 to-brand-50" />}
          <div className="flex flex-1 flex-col p-4">
            <div className="font-semibold">{a.title}</div>
            {a.excerpt && <p className="mt-1 line-clamp-3 text-sm text-zinc-600">{a.excerpt}</p>}
            <span className="mt-auto pt-3 text-sm text-brand-700">{readMore} →</span>
          </div>
        </Link>
      ))}
    </div>
  );
}
