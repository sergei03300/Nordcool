import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductForm, type ProductFormData } from "./product-form";
import { getProduct, listAssemblies, listAttributes, listCategories, listEquipmentModels } from "@/lib/admin/products";
import { DeleteProduct } from "./delete-product";
import { ProductPhotos } from "./product-photos";
import { MAX_IMAGES_PER_PRODUCT } from "@/lib/media";

export default function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}>
      <EditProduct params={params} />
    </Suspense>
  );
}

async function EditProduct({ params }: { params: PageProps<"/admin/products/[id]">["params"] }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [data, models, categories, assemblies, attributes] = await Promise.all([getProduct(id), listEquipmentModels(), listCategories(), listAssemblies(), listAttributes()]);
  if (!data) notFound();
  const { product: p, translations: t, aliases, modelIds, relations, attributeValues } = data;

  const aliasList = (kind: string) => aliases.filter((a) => a.kind === kind).map((a) => a.number).join("\n");
  const relList = (kind: string) => relations.filter((r) => r.kind === kind).map((r) => r.sku).join("\n");
  const tr = (locale: string) => ({
    name: t[locale]?.name ?? "",
    slug: t[locale]?.slug ?? "",
    short: t[locale]?.shortDescription ?? "",
    desc: t[locale]?.description ?? "",
    seoTitle: t[locale]?.seoTitle ?? "",
    seoDesc: t[locale]?.seoDescription ?? "",
  });

  const initial: ProductFormData = {
    id: p.id,
    sku: p.sku,
    status: p.status,
    categoryId: p.categoryId ? String(p.categoryId) : "",
    categories: categories.map((c) => ({ id: c.id, name: c.name ?? c.slug })),
    assemblyId: p.assemblyId ? String(p.assemblyId) : "",
    assemblies: assemblies.map((a) => ({ id: a.id, name: a.name ?? a.slug })),
    competitorName: p.competitorName ?? "",
    competitorPricePln: p.competitorPricePln ?? "",
    competitorCheckedAt: p.competitorCheckedAt ? p.competitorCheckedAt.toISOString().slice(0, 10) : "",
    vatRate: String(Number(p.vatRate)),
    priceGrossPln: p.priceGrossPln,
    landedCostPln: p.landedCostPln ?? "",
    stockQty: String(p.stockQty),
    weightG: p.weightG?.toString() ?? "",
    lengthMm: p.lengthMm?.toString() ?? "",
    widthMm: p.widthMm?.toString() ?? "",
    heightMm: p.heightMm?.toString() ?? "",
    ru: tr("ru"),
    pl: tr("pl"),
    oem: aliasList("oem"),
    interchange: aliasList("interchange"),
    competitorNumbers: aliasList("competitor"),
    analog: relList("analog"),
    accessory: relList("accessory"),
    kit: relList("kit"),
    replaces: relList("replaces"),
    models: models.map((m) => ({ id: m.id, label: `${m.make} · ${m.modelName}`, checked: modelIds.has(m.id) })),
    attributes: attributes.map((a) => ({ id: a.id, name: a.nameRu ?? a.code, unit: a.unit, kind: a.kind, value: attributeValues[a.id] ?? "" })),
  };

  return (
    <div className="space-y-4">
      <Link href="/admin" className="text-sm text-zinc-500 underline">← Все товары</Link>
      {p.status === "active" && initial.ru.slug && (
        <Link href={`/ru/p/${initial.ru.slug}`} className="float-right text-sm text-blue-700 underline">Открыть в магазине ↗</Link>
      )}
      <h1 className="text-xl font-semibold">
        <span className="font-mono">{p.sku}</span> · {initial.ru.name || "без названия"}
      </h1>
      <ProductPhotos id={p.id} images={p.imageUrls} max={MAX_IMAGES_PER_PRODUCT} />
      <ProductForm initial={initial} />
      <DeleteProduct id={p.id} sku={p.sku} />
    </div>
  );
}
