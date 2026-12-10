"use server";

import { eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import * as s from "@/db/schema";
import { checkAdminAuth } from "@/lib/admin-auth";
import { slugify } from "@/lib/catalog";

async function requireAdmin() {
  if (checkAdminAuth((await headers()).get("authorization")) !== "ok") throw new Error("Unauthorized");
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export interface ArticleState { ok: boolean; message: string; errors: string[] }

/** Creates (id = 0) or updates an article with its ru/pl translations and linked products. */
export async function saveArticle(id: number, _prev: ArticleState, fd: FormData): Promise<ArticleState> {
  await requireAdmin();
  const errors: string[] = [];
  const status = str(fd, "status") as (typeof s.productStatus.enumValues)[number];
  if (!s.productStatus.enumValues.includes(status)) errors.push("Неизвестный статус");
  const coverUrl = str(fd, "coverUrl") || null;
  if (coverUrl && !/^https?:\/\//.test(coverUrl)) errors.push("Обложка: ссылка должна начинаться с http(s)://");
  const publishedAt = str(fd, "publishedAt") ? new Date(str(fd, "publishedAt")) : null;

  const tr = (["ru", "pl"] as const).map((locale) => ({
    locale,
    title: str(fd, `title_${locale}`),
    slug: slugify(str(fd, `slug_${locale}`) || str(fd, `title_${locale}`)),
    excerpt: str(fd, `excerpt_${locale}`) || null,
    bodyMd: str(fd, `body_${locale}`),
    seoTitle: str(fd, `seoTitle_${locale}`).slice(0, 70) || null,
    seoDescription: str(fd, `seoDesc_${locale}`).slice(0, 170) || null,
  })).filter((t) => t.title || t.bodyMd);
  if (!tr.length) errors.push("Нужен заголовок хотя бы на одном языке");
  for (const t of tr) if (!t.title) errors.push(`Заголовок (${t.locale}) пустой`);

  const skus = [...new Set(str(fd, "skus").split(/[\s,;]+/).map((x) => x.trim().toUpperCase()).filter(Boolean))];
  const found = skus.length ? await db.select({ id: s.products.id, sku: s.products.sku }).from(s.products).where(inArray(s.products.sku, skus)) : [];
  const bySku = new Map(found.map((r) => [r.sku, r.id]));
  for (const sku of skus) if (!bySku.has(sku)) errors.push(`Нет товара с SKU ${sku}`);
  if (errors.length) return { ok: false, message: "Не сохранено", errors };

  let articleId = id;
  try {
    await db.transaction(async (tx) => {
      if (articleId) await tx.update(s.articles).set({ status, coverUrl, publishedAt }).where(eq(s.articles.id, articleId));
      else articleId = (await tx.insert(s.articles).values({ status, coverUrl, publishedAt }).returning({ id: s.articles.id }))[0].id;
      await tx.delete(s.articleTranslations).where(eq(s.articleTranslations.articleId, articleId));
      await tx.insert(s.articleTranslations).values(tr.map((t) => ({ ...t, articleId })));
      await tx.delete(s.articleProducts).where(eq(s.articleProducts.articleId, articleId));
      if (skus.length) await tx.insert(s.articleProducts).values(skus.map((sku, i) => ({ articleId, productId: bySku.get(sku)!, sortOrder: i })));
    });
  } catch (e) {
    if (/article_translations_locale_slug_idx/.test(String((e as { cause?: unknown })?.cause ?? e)) || (e as { cause?: { code?: string } })?.cause?.code === "23505") {
      return { ok: false, message: "Не сохранено", errors: ["Адрес (slug) уже занят другой статьёй"] };
    }
    throw e;
  }
  if (!id) redirect(`/admin/articles/${articleId}`);
  refresh();
  return { ok: true, message: "Сохранено", errors: [] };
}

export async function deleteArticle(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || fd.get("confirm") !== "yes") return;
  await db.delete(s.articles).where(eq(s.articles.id, id));
  redirect("/admin/articles");
}
