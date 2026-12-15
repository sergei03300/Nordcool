import Link from "next/link";
import { Suspense } from "react";
import { NewProductForm } from "./new-product-form";
import { listAssemblies } from "@/lib/admin/products";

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
  const assemblies = await listAssemblies();
  return <NewProductForm assemblies={assemblies.map((a) => ({ id: a.id, name: a.label }))} />;
}
