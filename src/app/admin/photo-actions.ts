"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import * as s from "@/db/schema";
import { checkAdminAuth } from "@/lib/admin-auth";
import { deleteUnusedMedia } from "@/lib/admin/media-cleanup";
import { isValidImageUrl, MAX_IMAGES_PER_PRODUCT, saveProductImage, UploadError } from "@/lib/media";

export interface PhotoResult { ok: boolean; message: string }

async function requireAdmin() {
  if (checkAdminAuth((await headers()).get("authorization")) !== "ok") throw new Error("Unauthorized");
}

async function load(id: number) {
  const [p] = await db.select({ sku: s.products.sku, imageUrls: s.products.imageUrls }).from(s.products).where(eq(s.products.id, id));
  return p ?? null;
}

async function store(id: number, imageUrls: string[]) {
  await db.update(s.products).set({ imageUrls, updatedAt: new Date() }).where(eq(s.products.id, id));
  refresh();
}

/** One file per call: the client uploads files one by one to stay under the body size limit. */
export async function uploadProductImage(id: number, fd: FormData): Promise<PhotoResult> {
  await requireAdmin();
  const p = await load(id);
  if (!p) return { ok: false, message: "Товар не найден" };
  const file = fd.get("file");
  if (!(file instanceof File)) return { ok: false, message: "Файл не передан" };
  if (p.imageUrls.length >= MAX_IMAGES_PER_PRODUCT) return { ok: false, message: `${file.name}: не больше ${MAX_IMAGES_PER_PRODUCT} фото на товар` };
  let url: string;
  try {
    url = await saveProductImage(p.sku, Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    if (e instanceof UploadError) return { ok: false, message: `${file.name}: ${e.message}` };
    throw e;
  }
  // Re-read to append to the latest list in case another upload finished meanwhile.
  const fresh = await load(id);
  await store(id, [...(fresh?.imageUrls ?? []), url]);
  return { ok: true, message: `${file.name}: загружено` };
}

export async function addProductImageUrl(id: number, url: string): Promise<PhotoResult> {
  await requireAdmin();
  const p = await load(id);
  if (!p) return { ok: false, message: "Товар не найден" };
  const u = url.trim();
  if (!isValidImageUrl(u)) return { ok: false, message: "Ссылка должна начинаться с http(s)://" };
  if (p.imageUrls.includes(u)) return { ok: false, message: "Эта ссылка уже есть" };
  if (p.imageUrls.length >= MAX_IMAGES_PER_PRODUCT) return { ok: false, message: `Не больше ${MAX_IMAGES_PER_PRODUCT} фото на товар` };
  await store(id, [...p.imageUrls, u]);
  return { ok: true, message: "Ссылка добавлена" };
}

export async function removeProductImage(id: number, url: string): Promise<PhotoResult> {
  await requireAdmin();
  const p = await load(id);
  if (!p) return { ok: false, message: "Товар не найден" };
  await store(id, p.imageUrls.filter((u) => u !== url));
  await deleteUnusedMedia([url]);
  return { ok: true, message: "Фото удалено" };
}

/** Moves a photo to a new position; position 0 is the main photo. */
export async function moveProductImage(id: number, url: string, to: number): Promise<PhotoResult> {
  await requireAdmin();
  const p = await load(id);
  if (!p) return { ok: false, message: "Товар не найден" };
  const rest = p.imageUrls.filter((u) => u !== url);
  if (rest.length === p.imageUrls.length) return { ok: false, message: "Фото не найдено" };
  const pos = Math.max(0, Math.min(to, rest.length));
  rest.splice(pos, 0, url);
  await store(id, rest);
  return { ok: true, message: pos === 0 ? "Сделано главным фото" : "Порядок сохранён" };
}
