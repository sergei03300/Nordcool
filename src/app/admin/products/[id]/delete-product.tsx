import { deleteProduct } from "../../actions";

export function DeleteProduct({ id, sku }: { id: number; sku: string }) {
  return (
    <details className="rounded border border-red-200 bg-white p-4 text-sm">
      <summary className="cursor-pointer text-red-700">Удалить товар</summary>
      <form action={deleteProduct} className="mt-3 space-y-2">
        <input type="hidden" name="id" value={id} />
        <p className="text-zinc-600">Товар {sku} исчезнет из каталога вместе со связями и совместимостью. В прошлых заказах он останется. Если товар может вернуться, лучше поставить статус «Архив».</p>
        <label className="flex items-center gap-2"><input type="checkbox" name="confirm" value="yes" required /> Да, удалить {sku}</label>
        <button className="rounded bg-red-700 px-3 py-1.5 text-white">Удалить навсегда</button>
      </form>
    </details>
  );
}
