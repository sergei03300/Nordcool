import { Suspense } from "react";
import { AttributeForm } from "./attribute-form";
import { deleteAttribute } from "../catalog-actions";
import { listAttributes } from "@/lib/admin/products";

export default function AttributesPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Характеристики</h1>
      <p className="text-sm text-zinc-500">
        Общий справочник характеристик. Значения заполняются в карточке товара и одинаковы для всех языков (12, R404A, M8); переводятся только названия.
        С галочкой «фильтр» характеристика появляется в фильтрах каталога, если у товаров в списке есть её значения. Тип «число» сортирует значения по возрастанию.
        В CSV характеристики идут колонкой <code className="font-mono">specs</code>: <code className="font-mono">voltage=12;refrigerant=R404A</code>.
      </p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}><List /></Suspense>
    </div>
  );
}

async function List() {
  const rows = await listAttributes();
  return (
    <div className="space-y-2">
      {rows.map((a) => (
        <div key={a.id} className="rounded border border-zinc-200 bg-white p-3">
          <AttributeForm initial={a} />
          <div className="mt-2 flex items-center gap-4 text-xs text-zinc-500">
            <span>Заполнено у товаров: {a.count}</span>
            <form action={deleteAttribute} className="flex items-center gap-1">
              <input type="hidden" name="id" value={a.id} />
              <label className="flex items-center gap-1"><input type="checkbox" name="confirm" value="yes" required /> подтверждаю</label>
              <button className="text-red-700 underline">Удалить (значения у товаров тоже удалятся)</button>
            </form>
          </div>
        </div>
      ))}
      <div className="rounded border border-dashed border-zinc-300 bg-white p-3">
        <div className="mb-2 text-sm font-semibold">Новая характеристика</div>
        <AttributeForm initial={null} />
      </div>
    </div>
  );
}
