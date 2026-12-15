"use server";

import { and, eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import * as s from "@/db/schema";
import { assertAdmin } from "@/lib/admin-session";
import { ATTRIBUTE_CODE_RE, normalizeAttrValue } from "@/lib/attributes";
import { slugify } from "@/lib/catalog";
import { modelSlug } from "@/lib/unit-tree";

async function requireAdmin() {
  await assertAdmin();
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export interface ActionState { ok: boolean; message: string }

// ---------- Catalog tree: makes, unit types, series ----------

/** Latin URL segment: "Thermo King" -> "thermo-king". */
const urlSlug = (v: string) => modelSlug(v);

export async function saveMake(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = Number(str(fd, "id")) || null;
  const name = str(fd, "name");
  const slug = urlSlug(str(fd, "slug") || name);
  const sortOrder = Number(str(fd, "sortOrder")) || 0;
  const isActive = fd.get("isActive") === "on";
  if (!name) return { ok: false, message: "Нужно название марки" };
  const [taken] = await db.select({ id: s.unitMakes.id }).from(s.unitMakes).where(sql`${s.unitMakes.slug} = ${slug} or ${s.unitMakes.name} = ${name}`);
  if (taken && taken.id !== id) return { ok: false, message: `Марка ${name} (${slug}) уже есть` };
  await db.transaction(async (tx) => {
    if (id) {
      const [old] = await tx.select().from(s.unitMakes).where(eq(s.unitMakes.id, id));
      await tx.update(s.unitMakes).set({ name, slug, sortOrder, isActive }).where(eq(s.unitMakes.id, id));
      // Models keep the make as text (the catalog CSV names them "Make|Model"): rename it there too.
      if (old && old.name !== name) await tx.update(s.equipmentModels).set({ make: name }).where(eq(s.equipmentModels.make, old.name));
    } else {
      await tx.insert(s.unitMakes).values({ name, slug, sortOrder, isActive });
    }
  });
  refresh();
  return { ok: true, message: "Сохранено" };
}

export async function saveUnitType(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = Number(str(fd, "id")) || null;
  const nameRu = str(fd, "name_ru");
  const namePl = str(fd, "name_pl");
  const slug = urlSlug(str(fd, "slug") || namePl);
  const sortOrder = Number(str(fd, "sortOrder")) || 0;
  if (!nameRu || !namePl) return { ok: false, message: "Нужны названия на ru и pl" };
  const [taken] = await db.select({ id: s.unitTypes.id }).from(s.unitTypes).where(eq(s.unitTypes.slug, slug));
  if (taken && taken.id !== id) return { ok: false, message: `Адрес ${slug} уже занят` };
  await db.transaction(async (tx) => {
    let tid = id;
    if (tid) await tx.update(s.unitTypes).set({ slug, sortOrder }).where(eq(s.unitTypes.id, tid));
    else tid = (await tx.insert(s.unitTypes).values({ slug, sortOrder }).returning({ id: s.unitTypes.id }))[0].id;
    for (const [locale, name] of [["ru", nameRu], ["pl", namePl]] as const) {
      await tx.insert(s.unitTypeTranslations).values({ typeId: tid, locale, name })
        .onConflictDoUpdate({ target: [s.unitTypeTranslations.typeId, s.unitTypeTranslations.locale], set: { name } });
    }
  });
  refresh();
  return { ok: true, message: "Сохранено" };
}

export async function deleteUnitType(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || fd.get("confirm") !== "yes") return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.unitSeries).where(eq(s.unitSeries.typeId, id));
  if (n > 0) return; // the page offers delete only for types without series
  await db.delete(s.unitTypes).where(eq(s.unitTypes.id, id));
  refresh();
}

export async function saveSeries(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = Number(str(fd, "id")) || null;
  const makeId = Number(str(fd, "makeId"));
  const typeId = Number(str(fd, "typeId"));
  const name = str(fd, "name");
  const slug = urlSlug(str(fd, "slug") || name);
  const sortOrder = Number(str(fd, "sortOrder")) || 0;
  const isActive = fd.get("isActive") === "on";
  if (!name || !Number.isInteger(makeId) || !Number.isInteger(typeId)) return { ok: false, message: "Нужны марка, тип установки и название серии" };
  const [taken] = await db.select({ id: s.unitSeries.id }).from(s.unitSeries).where(and(eq(s.unitSeries.makeId, makeId), eq(s.unitSeries.slug, slug)));
  if (taken && taken.id !== id) return { ok: false, message: `У этой марки уже есть серия с адресом ${slug}` };
  const [make] = await db.select().from(s.unitMakes).where(eq(s.unitMakes.id, makeId));
  if (!make) return { ok: false, message: "Неизвестная марка" };
  await db.transaction(async (tx) => {
    if (id) {
      await tx.update(s.unitSeries).set({ makeId, typeId, name, slug, sortOrder, isActive }).where(eq(s.unitSeries.id, id));
      await tx.update(s.equipmentModels).set({ make: make.name }).where(eq(s.equipmentModels.seriesId, id));
    } else {
      await tx.insert(s.unitSeries).values({ makeId, typeId, name, slug, sortOrder, isActive });
    }
  });
  refresh();
  return { ok: true, message: "Сохранено" };
}

export async function deleteSeries(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || fd.get("confirm") !== "yes") return;
  await db.delete(s.unitSeries).where(eq(s.unitSeries.id, id)); // its models stay, without a series (hidden in the shop)
  refresh();
}

// ---------- Equipment models ----------

const optYear = (v: string) => (/^\d{4}$/.test(v) ? Number(v) : null);

export async function saveModel(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = Number(str(fd, "id")) || null;
  const seriesId = Number(str(fd, "seriesId")) || null;
  const modelName = str(fd, "modelName");
  const [series] = seriesId
    ? (await db.execute(sql`select s.id, mk.name as make from unit_series s join unit_makes mk on mk.id = s.make_id where s.id = ${seriesId}`)).rows as { id: number; make: string }[]
    : [];
  const make = series?.make ?? str(fd, "make");
  if (!make || !modelName) return { ok: false, message: "Нужны серия (или марка) и модель" };
  const slug = series ? urlSlug(str(fd, "slug") || modelName) : null;
  const [dup] = await db.select({ id: s.equipmentModels.id }).from(s.equipmentModels)
    .where(and(eq(s.equipmentModels.make, make), eq(s.equipmentModels.modelName, modelName)));
  if (dup && dup.id !== id) return { ok: false, message: `${make} ${modelName} уже есть. Используйте «Объединить».` };
  if (slug) {
    const [taken] = await db.select({ id: s.equipmentModels.id }).from(s.equipmentModels)
      .where(and(eq(s.equipmentModels.seriesId, seriesId!), eq(s.equipmentModels.slug, slug)));
    if (taken && taken.id !== id) return { ok: false, message: `В этой серии уже есть модель с адресом ${slug}` };
  }
  const values = {
    make, modelName, seriesId: series ? seriesId : null, slug, sortOrder: Number(str(fd, "sortOrder")) || 0,
    yearFrom: optYear(str(fd, "yearFrom")), yearTo: optYear(str(fd, "yearTo")),
  };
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
  const parentId = Number(str(fd, "parentId")) || null;
  if (!nameRu || !namePl) return { ok: false, message: "Нужны названия на ru и pl" };
  if (!slug) return { ok: false, message: "Адрес (slug) латиницей обязателен" };
  const [taken] = await db.select({ id: s.assemblies.id }).from(s.assemblies).where(eq(s.assemblies.slug, slug));
  if (taken && taken.id !== id) return { ok: false, message: `Адрес ${slug} уже занят` };
  // Two levels only: the parent must be a top node, and a node with children cannot become a child.
  if (parentId) {
    if (parentId === id) return { ok: false, message: "Узел не может входить сам в себя" };
    const [parent] = await db.select().from(s.assemblies).where(eq(s.assemblies.id, parentId));
    if (!parent || parent.parentId) return { ok: false, message: "Родителем может быть только узел верхнего уровня" };
    if (id) {
      const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.assemblies).where(eq(s.assemblies.parentId, id));
      if (n > 0) return { ok: false, message: "У этого узла есть вложенные узлы: он должен остаться верхнего уровня" };
    }
  }
  await db.transaction(async (tx) => {
    let aid = id;
    if (aid) await tx.update(s.assemblies).set({ slug, sortOrder, parentId }).where(eq(s.assemblies.id, aid));
    else aid = (await tx.insert(s.assemblies).values({ slug, sortOrder, parentId }).returning({ id: s.assemblies.id }))[0].id;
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
  await db.transaction(async (tx) => {
    await tx.update(s.assemblies).set({ parentId: null }).where(eq(s.assemblies.parentId, id)); // children move to the top level
    await tx.delete(s.assemblies).where(eq(s.assemblies.id, id)); // products keep working, their assembly becomes empty
  });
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
