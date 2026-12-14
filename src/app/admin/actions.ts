"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { deliverPending, enqueueMail } from "@/lib/mail/outbox";
import { orderStatusMail } from "@/lib/mail/templates";
import { releasesStock, returnStock, takeStock } from "@/lib/shop/stock";
import { SITE_URL } from "@/lib/site";
import { db } from "@/db";
import * as s from "@/db/schema";
import { assertAdmin } from "@/lib/admin-session";
import { deleteUnusedMedia } from "@/lib/admin/media-cleanup";
import { productIdsBySku, STATUSES, type ProductStatus } from "@/lib/admin/products";
import { normalizeAttrValue } from "@/lib/attributes";
import { slugify } from "@/lib/catalog";
import { groszToPln, plnToGrosz, quotePrice } from "@/lib/pricing";

export interface FormState {
  ok: boolean;
  message: string;
  errors: string[];
}

// The proxy already guards /admin; this check also covers server action requests directly.
async function requireAdmin() {
  await assertAdmin();
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const lines = (v: string) => v.split(/[\n;,]/).map((x) => x.trim()).filter(Boolean);

function optInt(v: string, label: string, errors: string[]): number | null {
  if (!v) return null;
  if (!/^\d+$/.test(v)) { errors.push(`${label}: нужно целое число ≥ 0`); return null; }
  return Number(v);
}

export async function updateProduct(id: number, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const errors: string[] = [];

  const status = str(fd, "status") as ProductStatus;
  if (!STATUSES.includes(status)) errors.push("Неизвестный статус");

  const assemblyRaw = str(fd, "assemblyId");
  const assemblyId = assemblyRaw ? Number(assemblyRaw) : null;
  if (assemblyId !== null && !Number.isInteger(assemblyId)) errors.push("Неизвестный узел");

  const vatRate = str(fd, "vatRate") || "23";
  if (!/^\d+$/.test(vatRate) || Number(vatRate) > 100) errors.push("НДС: целое число от 0 до 100");

  let landedCostPln: string | null = str(fd, "landedCostPln") || null;
  if (landedCostPln) {
    try { landedCostPln = groszToPln(plnToGrosz(landedCostPln)); } catch { errors.push("Себестоимость: число вида 46.27"); landedCostPln = null; }
  }
  let priceGrossPln = "";
  let competitorPricePln = "";
  let rule = "";
  try {
    const q = quotePrice(str(fd, "competitorPricePln"), Number(vatRate), landedCostPln);
    priceGrossPln = q.ourGrossPln;
    competitorPricePln = q.competitorNetPln;
    rule = q.rule;
  } catch {
    errors.push("Цена конкурента нетто: число вида 299.00");
  }

  const stockQty = optInt(str(fd, "stockQty"), "Остаток", errors) ?? 0;
  const weightG = optInt(str(fd, "weightG"), "Вес", errors);
  const lengthMm = optInt(str(fd, "lengthMm"), "Длина", errors);
  const widthMm = optInt(str(fd, "widthMm"), "Ширина", errors);
  const heightMm = optInt(str(fd, "heightMm"), "Высота", errors);


  const attrDefs = await db.select({ id: s.attributes.id, kind: s.attributes.kind, code: s.attributes.code }).from(s.attributes);
  const attrValues: { attributeId: number; value: string; valueNum: string | null }[] = [];
  for (const a of attrDefs) {
    const raw = str(fd, `attr_${a.id}`);
    if (!raw) continue;
    const n = normalizeAttrValue(a.kind, raw);
    if ("error" in n) errors.push(`Характеристика ${a.code}: ${n.error}`);
    else attrValues.push({ attributeId: a.id, ...n });
  }

  const tr = (["ru", "pl"] as const).map((locale) => ({
    locale,
    name: str(fd, `name_${locale}`),
    slug: str(fd, `slug_${locale}`),
    shortDescription: str(fd, `short_${locale}`) || null,
    description: str(fd, `desc_${locale}`) || null,
    seoTitle: str(fd, `seoTitle_${locale}`) || null,
    seoDescription: str(fd, `seoDesc_${locale}`) || null,
  }));
  if (!tr[0].name) errors.push("Название (ru) обязательно");
  for (const t of tr) {
    if (t.seoTitle && t.seoTitle.length > 70) errors.push(`SEO title (${t.locale}) длиннее 70 символов`);
    if (t.seoDescription && t.seoDescription.length > 170) errors.push(`SEO description (${t.locale}) длиннее 170 символов`);
  }

  const [current] = await db.select({ sku: s.products.sku }).from(s.products).where(eq(s.products.id, id));
  if (!current) return { ok: false, message: "Товар не найден", errors: [] };

  const relationInput = {
    analog: lines(str(fd, "analog")),
    accessory: lines(str(fd, "accessory")),
    kit: lines(str(fd, "kit")),
    replaces: lines(str(fd, "replaces")),
  };
  const allRefs = [...new Set(Object.values(relationInput).flat())];
  const refIds = await productIdsBySku(allRefs);
  for (const ref of allRefs) {
    if (ref === current.sku) errors.push(`Связи: товар не может ссылаться сам на себя (${ref})`);
    else if (!refIds.has(ref)) errors.push(`Связи: нет товара с SKU ${ref}`);
  }

  const modelIds = fd.getAll("models").map(Number).filter(Number.isInteger);
  const newModels = lines(str(fd, "newModels")).map((m) => {
    const [make, ...rest] = m.split("|");
    if (!make?.trim() || !rest.join("|").trim()) errors.push(`Модель «${m}»: формат «Марка|Модель»`);
    return { make: make?.trim() ?? "", modelName: rest.join("|").trim() };
  });

  const oem = lines(str(fd, "oem"));
  const interchange = lines(str(fd, "interchange"));
  const competitorNumbers = lines(str(fd, "competitorNumbers"));

  if (errors.length) return { ok: false, message: "Не сохранено", errors };

  try {
    await db.transaction(async (tx) => {
      await tx.update(s.products).set({
        status, assemblyId, vatRate, priceGrossPln, competitorPricePln, landedCostPln,
        competitorCheckedAt: str(fd, "competitorCheckedAt") ? new Date(str(fd, "competitorCheckedAt")) : null,
        stockQty, weightG, lengthMm, widthMm, heightMm,
        updatedAt: new Date(),
      }).where(eq(s.products.id, id));

      for (const t of tr) {
        if (!t.name) {
          await tx.delete(s.productTranslations).where(and(eq(s.productTranslations.productId, id), eq(s.productTranslations.locale, t.locale)));
          continue;
        }
        const values = { ...t, slug: slugify(t.slug || `${t.name}-${current.sku}`) };
        await tx.insert(s.productTranslations).values({ productId: id, ...values })
          .onConflictDoUpdate({ target: [s.productTranslations.productId, s.productTranslations.locale], set: values });
      }

      await tx.delete(s.productAliases).where(eq(s.productAliases.productId, id));
      const aliases = [
        ...oem.map((number) => ({ productId: id, number, kind: "oem" as const })),
        ...interchange.map((number) => ({ productId: id, number, kind: "interchange" as const })),
        ...competitorNumbers.map((number) => ({ productId: id, number, kind: "competitor" as const })),
      ];
      if (aliases.length) await tx.insert(s.productAliases).values(aliases);

      for (const m of newModels) {
        const [row] = await tx.insert(s.equipmentModels).values(m)
          .onConflictDoUpdate({ target: [s.equipmentModels.make, s.equipmentModels.modelName], set: { make: m.make } })
          .returning({ id: s.equipmentModels.id });
        modelIds.push(row.id);
      }
      await tx.delete(s.productCompatibility).where(eq(s.productCompatibility.productId, id));
      const uniqueModels = [...new Set(modelIds)];
      if (uniqueModels.length) {
        await tx.insert(s.productCompatibility).values(uniqueModels.map((equipmentModelId) => ({ productId: id, equipmentModelId })));
      }

      await tx.delete(s.productAttributes).where(eq(s.productAttributes.productId, id));
      if (attrValues.length) await tx.insert(s.productAttributes).values(attrValues.map((v) => ({ productId: id, ...v })));

      await tx.delete(s.productRelations).where(eq(s.productRelations.fromProductId, id));
      const rels = Object.entries(relationInput).flatMap(([kind, skus]) =>
        skus.map((sku, i) => ({ fromProductId: id, toProductId: refIds.get(sku)!, kind: kind as keyof typeof relationInput, sortOrder: i })));
      if (rels.length) await tx.insert(s.productRelations).values(rels).onConflictDoNothing();
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const cause = (e as { cause?: { code?: string } })?.cause?.code ?? (e as { code?: string })?.code;
    if (cause === "23505" || /product_translations_locale_slug_idx/.test(msg)) {
      return { ok: false, message: "Не сохранено", errors: ["Адрес (slug) уже занят другим товаром"] };
    }
    throw e;
  }

  refresh();
  const note = rule === "cost-floor" ? " (−3% ниже себестоимости, цена = себестоимость + 20%)" : "";
  return { ok: true, message: `Сохранено: ${priceGrossPln} PLN брутто${note}`, errors: [] };
}

/** Bulk change for the products ticked in the list: status, assembly node, a characteristic or compatibility (one model or a whole series). */
export async function bulkUpdate(fd: FormData) {
  await requireAdmin();
  const ids = [...new Set(fd.getAll("ids").map(Number).filter(Number.isInteger))];
  if (!ids.length) return;
  const field = str(fd, "bulkField");
  const value = str(fd, "bulkValue");
  const now = new Date();
  if (field === "status") {
    if (!STATUSES.includes(value as ProductStatus)) return;
    await db.update(s.products).set({ status: value as ProductStatus, updatedAt: now }).where(inArray(s.products.id, ids));
  } else if (field === "addSeries" || field === "removeSeries") {
    const seriesId = Number(value);
    if (!Number.isInteger(seriesId)) return;
    const idList = sql.join(ids.map((x) => sql`${x}`), sql`, `);
    if (field === "addSeries") {
      await db.execute(sql`insert into product_compatibility (product_id, equipment_model_id)
        select p.id, m.id from products p cross join equipment_models m where p.id in (${idList}) and m.series_id = ${seriesId}
        on conflict do nothing`);
    } else {
      await db.execute(sql`delete from product_compatibility where product_id in (${idList})
        and equipment_model_id in (select id from equipment_models where series_id = ${seriesId})`);
    }
  } else if (field === "assembly") {
    const assemblyId = value ? Number(value) : null;
    if (assemblyId !== null && !Number.isInteger(assemblyId)) return;
    await db.update(s.products).set({ assemblyId, updatedAt: now }).where(inArray(s.products.id, ids));
  } else if (field === "attribute") {
    const attributeId = Number(str(fd, "bulkAttribute"));
    const [def] = await db.select().from(s.attributes).where(eq(s.attributes.id, attributeId));
    if (!def) return;
    if (!value) {
      await db.delete(s.productAttributes).where(and(eq(s.productAttributes.attributeId, attributeId), inArray(s.productAttributes.productId, ids)));
    } else {
      const n = normalizeAttrValue(def.kind, value);
      if ("error" in n) return;
      await db.insert(s.productAttributes).values(ids.map((productId) => ({ productId, attributeId, ...n })))
        .onConflictDoUpdate({ target: [s.productAttributes.productId, s.productAttributes.attributeId], set: { value: n.value, valueNum: n.valueNum } });
    }
  } else if (field === "addModel" || field === "removeModel") {
    const equipmentModelId = Number(value);
    if (!Number.isInteger(equipmentModelId)) return;
    if (field === "addModel") {
      await db.insert(s.productCompatibility).values(ids.map((productId) => ({ productId, equipmentModelId }))).onConflictDoNothing();
    } else {
      await db.delete(s.productCompatibility).where(and(eq(s.productCompatibility.equipmentModelId, equipmentModelId), inArray(s.productCompatibility.productId, ids)));
    }
  }
  refresh();
}

/** Recalculate every product's gross price from its stored competitor net price (-3% rule, never below cost). */
export async function recalcAllPrices() {
  await requireAdmin();
  const rows = await db
    .select({ id: s.products.id, c: s.products.competitorPricePln, vat: s.products.vatRate, cost: s.products.landedCostPln })
    .from(s.products);
  await db.transaction(async (tx) => {
    for (const r of rows) {
      if (!r.c) continue;
      const q = quotePrice(r.c, Number(r.vat), r.cost);
      await tx.update(s.products).set({ priceGrossPln: q.ourGrossPln }).where(eq(s.products.id, r.id));
    }
  });
  refresh();
}


export async function setOrderStatus(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const status = String(fd.get("status")) as (typeof s.orderStatus.enumValues)[number];
  if (!Number.isInteger(id) || !s.orderStatus.enumValues.includes(status)) return;
  const [before] = await db.select().from(s.orders).where(eq(s.orders.id, id));
  if (!before) return;
  // Tracking number is saved with the status form (the field is optional).
  const tracking = fd.has("trackingNumber") ? String(fd.get("trackingNumber") ?? "").trim().replace(/\s+/g, "").slice(0, 64) || null : before.trackingNumber;
  if (tracking !== before.trackingNumber) {
    await db.update(s.orders).set({ trackingNumber: tracking }).where(eq(s.orders.id, id));
    await db.insert(s.orderEvents).values({ orderId: id, kind: "note", note: tracking ? `Номер посылки: ${tracking}` : "Номер посылки удалён" });
  }
  if (status === before.status) { refresh(); return; }
  await db.transaction(async (tx) => {
    await tx.update(s.orders).set({ status, ...(status === "paid" && !before.paidAt ? { paidAt: new Date() } : {}) }).where(eq(s.orders.id, id));
    await tx.insert(s.orderEvents).values({ orderId: id, kind: "status", fromStatus: before.status, toStatus: status });
    if (releasesStock(status) && !releasesStock(before.status)) await returnStock(tx, id);
    if (!releasesStock(status) && releasesStock(before.status)) await takeStock(tx, id);
  });
  if (fd.get("notify") === "yes" && status !== "pending") {
    const locale = before.locale === "ru" ? "ru" : "pl";
    await enqueueMail(db, {
      kind: "order_status", to: before.email, orderId: id,
      mail: orderStatusMail({ number: before.number, locale, fullName: before.fullName, status, orderUrl: `${SITE_URL}/${locale}/order/${before.number}`, trackingNumber: tracking }),
    });
    after(() => deliverPending().catch((e) => console.error("mail delivery failed", e)));
  }
  refresh();
}

export async function addOrderNote(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const note = String(fd.get("note") ?? "").trim().slice(0, 2000);
  if (!Number.isInteger(id) || !note) return;
  const [o] = await db.select({ id: s.orders.id }).from(s.orders).where(eq(s.orders.id, id));
  if (!o) return;
  await db.insert(s.orderEvents).values({ orderId: id, kind: "note", note });
  refresh();
}

export async function createProduct(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const errors: string[] = [];
  const sku = str(fd, "sku").toUpperCase();
  const name = str(fd, "name_ru");
  const assemblyId = Number(str(fd, "assemblyId")) || null;
  if (!/^[A-Z0-9][A-Z0-9-]{1,63}$/.test(sku)) errors.push("SKU: латинские буквы, цифры и дефис, например NC-0500");
  if (!name) errors.push("Название (ru) обязательно");
  let priceGrossPln = "0.00";
  let competitorPricePln: string | null = null;
  if (str(fd, "competitorPricePln")) {
    try {
      const q = quotePrice(str(fd, "competitorPricePln"));
      priceGrossPln = q.ourGrossPln;
      competitorPricePln = q.competitorNetPln;
    } catch { errors.push("Цена конкурента нетто: число вида 299.00"); }
  }
  if (!errors.length) {
    const [dup] = await db.select({ id: s.products.id }).from(s.products).where(eq(s.products.sku, sku));
    if (dup) errors.push(`SKU ${sku} уже есть`);
  }
  if (errors.length) return { ok: false, message: "Не создано", errors };

  const id = await db.transaction(async (tx) => {
    const [p] = await tx.insert(s.products).values({
      sku, status: "draft", assemblyId, priceGrossPln, competitorPricePln,
      competitorCheckedAt: competitorPricePln ? new Date() : null,
    }).returning({ id: s.products.id });
    await tx.insert(s.productTranslations).values({ productId: p.id, locale: "ru", name, slug: slugify(`${name}-${sku}`) });
    return p.id;
  });
  redirect(`/admin/products/${id}`);
}

/** Deletes a product. Past orders keep their own copy of SKU, name and price. */
export async function deleteProduct(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || fd.get("confirm") !== "yes") return;
  const [gone] = await db.delete(s.products).where(eq(s.products.id, id)).returning({ imageUrls: s.products.imageUrls });
  if (gone) await deleteUnusedMedia(gone.imageUrls);
  redirect("/admin");
}
