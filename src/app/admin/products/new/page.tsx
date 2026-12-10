import Link from "next/link";
import { Suspense } from "react";
import { NewProductForm } from "./new-product-form";
import { listCategories } from "@/lib/admin/products";

export default function NewProductPage() {
  return (
    <div className="max-w-xl space-y-4">
      <Link href="/admin" className="text-sm text-zinc-500 underline">← Все товары</Link>
      <h1 className="text-xl font-semibold">Новый товар</h1>
      <p className="text-sm text-zinc-500">Товар создаётся черновиком. Остальные поля (номера, связи, совместимость, pl) заполняются на следующей странице.</p>
      <Suspense fallback={null}><Form /></Suspense>
    </div>
  );
}

async function Form() {
  const categories = await listCategories();
  return <NewProductForm categories={categories.map((c) => ({ id: c.id, name: c.name ?? c.slug }))} />;
}
