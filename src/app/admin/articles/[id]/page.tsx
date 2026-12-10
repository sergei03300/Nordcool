import { sql } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteArticle } from "../../article-actions";
import { ArticleForm, type ArticleFormData } from "./article-form";
import { db } from "@/db";

const empty = { title: "", slug: "", excerpt: "", body: "", seoTitle: "", seoDesc: "" };

export default function EditArticlePage(props: PageProps<"/admin/articles/[id]">) {
  return <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><Edit {...props} /></Suspense>;
}

async function Edit({ params }: PageProps<"/admin/articles/[id]">) {
  const raw = (await params).id;
  const id = raw === "new" ? 0 : Number(raw);
  if (!Number.isInteger(id)) notFound();
  let initial: ArticleFormData = { id: 0, status: "draft", coverUrl: "", publishedAt: "", skus: "", ru: { ...empty }, pl: { ...empty } };
  if (id) {
    const [a] = (await db.execute(sql`select status, cover_url as "coverUrl", published_at as "publishedAt" from articles where id = ${id}`)).rows as { status: string; coverUrl: string | null; publishedAt: Date | null }[];
    if (!a) notFound();
    const trs = (await db.execute(sql`select * from article_translations where article_id = ${id}`)).rows as Record<string, string | null>[];
    const skus = (await db.execute(sql`select p.sku from article_products ap join products p on p.id = ap.product_id where ap.article_id = ${id} order by ap.sort_order`)).rows.map((r) => r.sku).join("\n");
    const t = (l: string) => {
      const r = trs.find((x) => x.locale === l);
      return r ? { title: r.title ?? "", slug: r.slug ?? "", excerpt: r.excerpt ?? "", body: r.body_md ?? "", seoTitle: r.seo_title ?? "", seoDesc: r.seo_description ?? "" } : { ...empty };
    };
    initial = { id, status: a.status, coverUrl: a.coverUrl ?? "", publishedAt: a.publishedAt ? new Date(a.publishedAt).toISOString().slice(0, 10) : "", skus, ru: t("ru"), pl: t("pl") };
  }
  return (
    <div className="space-y-4">
      <Link href="/admin/articles" className="text-sm text-zinc-500 underline">← Все статьи</Link>
      {id > 0 && initial.status === "active" && (
        <span className="float-right space-x-3 text-sm">
          {initial.ru.slug && <Link href={`/ru/blog/${initial.ru.slug}`} className="text-blue-700 underline">ru ↗</Link>}
          {initial.pl.slug && <Link href={`/pl/blog/${initial.pl.slug}`} className="text-blue-700 underline">pl ↗</Link>}
        </span>
      )}
      <h1 className="text-xl font-semibold">{id ? initial.ru.title || initial.pl.title : "Новая статья"}</h1>
      <ArticleForm initial={initial} />
      {id > 0 && (
        <details className="rounded border border-red-200 bg-white p-4 text-sm">
          <summary className="cursor-pointer text-red-700">Удалить статью</summary>
          <form action={deleteArticle} className="mt-3 flex items-center gap-3">
            <input type="hidden" name="id" value={id} />
            <label className="flex items-center gap-2"><input type="checkbox" name="confirm" value="yes" required /> Да, удалить</label>
            <button className="rounded bg-red-700 px-3 py-1.5 text-white">Удалить навсегда</button>
          </form>
        </details>
      )}
    </div>
  );
}
