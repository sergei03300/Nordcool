"use server";

import { and, eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import * as s from "@/db/schema";
import { checkAdminAuth } from "@/lib/admin-auth";
import { ATTRIBUTE_CODE_RE, normalizeAttrValue } from "@/lib/attributes";
import { slugify } from "@/lib/catalog";

async function requireAdmin() {
  if (checkAdminAuth((await headers()).get("authorization")) !== "ok") throw new Error("Unauthorized");
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export interface ActionState { ok: boolean; message: string }

// ---------- Categories ----------

export async function saveCategory(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = Number(str(fd, "id")) || null;
  const nameRu = str(fd, "name_ru");
  const namePl = str(fd, "name_pl");
  const slug = slugify(str(fd, "slug") || namePl || nameRu).replace(/[^a-z0-9-]/g, "");
  const sortOrder = Number(str(fd, "sortOrder")) || 0;
  const isActive = fd.get("isActive") === "on";
  if (!nameRu || !namePl) return { ok: false, message: "Нужны названия на ru и pl" };
  if (!slug) return { ok: false, message: "Адрес (slug) латиницей обязателен" };
  const [taken] = await db.select({ id: s.categories.id }).from(s.categories).where(eq(s.categories.slug, slug));
  if (taken && taken.id !== id) return { ok: false, message: `Адрес ${slug} уже занят` };

  await db.transaction(async (tx) => {
    let catId = id;
    if (catId) await tx.update(s.categories).set({ slug, sortOrder, isActive }).where(eq(s.categories.id, catId));
    else catId = (await tx.insert(s.categories).values({ slug, sortOrder, isActive }).returning({ id: s.categories.id }))[0].id;
    for (const [locale, name, description] of [["ru", nameRu, str(fd, "desc_ru")], ["pl", namePl, str(fd, "desc_pl")]] as const) {
      await tx.insert(s.categoryTranslations).values({ categoryId: catId, locale, name, description: description || null })
        .onConflictDoUpdate({ target: [s.categoryTranslations.categoryId, s.categoryTranslations.locale], set: { name, description: description || null } });
    }
  });
  refresh();
  return { ok: true, message: "Сохранено" };
}

export async function deleteCategory(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id)) return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.products).where(eq(s.products.categoryId, id));
  if (n > 0) return; // the page only offers delete for empty categories
  await db.delete(s.categories).where(eq(s.categories.id, id));
  refresh();
}

// ---------- Equipment models ----------

const optYear = (v: string) => (/^\d{4}$/.test(v) ? Number(v) : null);

export async function saveModel(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = Number(str(fd, "id")) || null;
  const make = str(fd, "make");
  const modelName = str(fd, "modelName");
  if (!make || !modelName) return { ok: false, message: "Нужны марка и модель" };
  const [dup] = await db.select({ id: s.equipmentModels.id }).from(s.equipmentModels)
    .where(and(eq(s.equipmentModels.make, make), eq(s.equipmentModels.modelName, modelName)));
  if (dup && dup.id !== id) return { ok: false, message: `${make} ${modelName} уже есть. Используйте «Объединить».` };
  const values = { make, modelName, series: str(fd, "series") || null, yearFrom: optYear(str(fd, "yearFrom")), yearTo: optYear(str(fd, "yearTo")) };
  if (id) await db.update(s.equipmentModels).set(values).where(eq(s.equipmentModels.id, id));
  else await db.insert(s.equipmentModels).values(values);
  refresh();
  return { ok: true, message: "Сохранено" };
}

/** Moves all compatibility from one model to another, then deletes the first. */
export async function mergeModel(fd: FormData) {
  await requireAdmin();
  const from = Number(fd.get("id"));
  const into = Number(fd.get("into"));
  if (!Number.isInteger(from) || !Number.isInteger(into) || from === into) return;
  await db.transaction(async (tx) => {
    await tx.execute(sql`
      insert into product_compatibility (product_id, equipment_model_id)
      select product_id, ${into} from product_compatibility where equipment_model_id = ${from}
      on conflict do nothing`);
    await tx.delete(s.equipmentModels).where(eq(s.equipmentModels.id, from));
  });
  refresh();
}

export async function deleteModel(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || fd.get("confirm") !== "yes") return;
  await db.delete(s.equipmentModels).where(eq(s.equipmentModels.id, id));
  refresh();
}

// ---------- Assemblies ----------

export async function saveAssembly(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = Number(str(fd, "id")) || null;
  const nameRu = str(fd, "name_ru");
  const namePl = str(fd, "name_pl");
  const slug = slugify(str(fd, "slug") || namePl || nameRu).replace(/[^a-z0-9-]/g, "");
  const sortOrder = Number(str(fd, "sortOrder")) || 0;
  if (!nameRu || !namePl) return { ok: false, message: "Нужны названия на ru и pl" };
  if (!slug) return { ok: false, message: "Адрес (slug) латиницей обязателен" };
  const [taken] = await db.select({ id: s.assemblies.id }).from(s.assemblies).where(eq(s.assemblies.slug, slug));
  if (taken && taken.id !== id) return { ok: false, message: `Адрес ${slug} уже занят` };
  await db.transaction(async (tx) => {
    let aid = id;
    if (aid) await tx.update(s.assemblies).set({ slug, sortOrder }).where(eq(s.assemblies.id, aid));
    else aid = (await tx.insert(s.assemblies).values({ slug, sortOrder }).returning({ id: s.assemblies.id }))[0].id;
    for (const [locale, name] of [["ru", nameRu], ["pl", namePl]] as const) {
      await tx.insert(s.assemblyTranslations).values({ assemblyId: aid, locale, name })
        .onConflictDoUpdate({ target: [s.assemblyTranslations.assemblyId, s.assemblyTranslations.locale], set: { name } });
    }
  });
  refresh();
  return { ok: true, message: "Сохранено" };
}

export async function deleteAssembly(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || fd.get("confirm") !== "yes") return;
  await db.delete(s.assemblies).where(eq(s.assemblies.id, id)); // products keep working, their assembly becomes empty
  refresh();
}

// ---------- Characteristics (attributes) ----------

export async function saveAttribute(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = Number(str(fd, "id")) || null;
  const nameRu = str(fd, "name_ru");
  const namePl = str(fd, "name_pl");
  const code = (str(fd, "code") || slugify(namePl || nameRu).replace(/-/g, "_")).toLowerCase();
  const kind = str(fd, "kind") === "number" ? "number" : "text";
  const unit = str(fd, "unit") || null;
  const filterable = fd.get("filterable") === "on";
  const sortOrder = Number(str(fd, "sortOrder")) || 0;
  if (!nameRu || !namePl) return { ok: false, message: "Нужны названия на ru и pl" };
  if (!ATTRIBUTE_CODE_RE.test(code)) return { ok: false, message: "Код: латиница, цифры и _, начинается с буквы (например voltage)" };
  if (unit && unit.length > 20) return { ok: false, message: "Единица: до 20 символов" };
  const [taken] = await db.select({ id: s.attributes.id }).from(s.attributes).where(eq(s.attributes.code, code));
  if (taken && taken.id !== id) return { ok: false, message: `Код ${code} уже занят` };

  // Switching to "number" is allowed only when every stored value is a number.
  const updates: { productId: number; value: string; valueNum: string | null }[] = [];
  if (id) {
    const values = await db.select().from(s.productAttributes).where(eq(s.productAttributes.attributeId, id));
    const bad: string[] = [];
    for (const v of values) {
      const n = normalizeAttrValue(kind, v.value);
      if ("error" in n) bad.push(v.value);
      else updates.push({ productId: v.productId, ...n });
    }
    if (bad.length) return { ok: false, message: `Нельзя сделать числом: есть нечисловые значения (${[...new Set(bad)].slice(0, 5).join(", ")})` };
  }

  await db.transaction(async (tx) => {
    let aid = id;
    if (aid) await tx.update(s.attributes).set({ code, kind, unit, filterable, sortOrder }).where(eq(s.attributes.id, aid));
    else aid = (await tx.insert(s.attributes).values({ code, kind, unit, filterable, sortOrder }).returning({ id: s.attributes.id }))[0].id;
    for (const [locale, name] of [["ru", nameRu], ["pl", namePl]] as const) {
      await tx.insert(s.attributeTranslations).values({ attributeId: aid, locale, name })
        .onConflictDoUpdate({ target: [s.attributeTranslations.attributeId, s.attributeTranslations.locale], set: { name } });
    }
    for (const u of updates) {
      await tx.update(s.productAttributes).set({ value: u.value, valueNum: u.valueNum })
        .where(and(eq(s.productAttributes.attributeId, aid), eq(s.productAttributes.productId, u.productId)));
    }
  });
  refresh();
  return { ok: true, message: "Сохранено" };
}

export async function deleteAttribute(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || fd.get("confirm") !== "yes") return;
  await db.delete(s.attributes).where(eq(s.attributes.id, id)); // values on products are removed with it
  refresh();
}
