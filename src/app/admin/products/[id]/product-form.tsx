"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { updateProduct, type FormState } from "../../actions";
import { STATUS_LABELS } from "@/lib/admin/labels";
import { quotePrice } from "@/lib/pricing";

interface LocaleFields { name: string; slug: string; short: string; desc: string; seoTitle: string; seoDesc: string }

export interface ProductFormData {
  id: number;
  sku: string;
  status: string;
  assemblyId: string;
  assemblies: { id: number; name: string }[];
  competitorName: string;
  competitorPricePln: string;
  competitorCheckedAt: string;
  vatRate: string;
  priceGrossPln: string;
  landedCostPln: string;
  stockQty: string;
  weightG: string;
  lengthMm: string;
  widthMm: string;
  heightMm: string;
  ru: LocaleFields;
  pl: LocaleFields;
  oem: string;
  interchange: string;
  competitorNumbers: string;
  analog: string;
  accessory: string;
  kit: string;
  replaces: string;
  /** Compatible models, grouped by make and series ("Thermo King · SLXi"). */
  models: { id: number; label: string; group: string; checked: boolean }[];
  attributes: { id: number; name: string; unit: string | null; kind: "number" | "text"; value: string }[];
}

const input = "w-full rounded border border-zinc-300 px-2 py-1.5 text-sm";
const area = `${input} font-mono`;

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-zinc-600">{label}</span>
      {children}
      {hint && <span className="block text-xs text-zinc-400">{hint}</span>}
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded border border-zinc-200 bg-white p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const initialState: FormState = { ok: false, message: "", errors: [] };

export function ProductForm({ initial }: { initial: ProductFormData }) {
  const [state, action, pending] = useActionState(updateProduct.bind(null, initial.id), initialState);
  const [competitor, setCompetitor] = useState(initial.competitorPricePln);
  const [vat, setVat] = useState(initial.vatRate);
  const [cost, setCost] = useState(initial.landedCostPln);

  let preview = "";
  let floorNote = "";
  try {
    let validCost: string | null = null;
    try { if (cost) validCost = quotePrice(cost, 0).competitorNetPln; } catch {}
    const q = quotePrice(competitor, Number(vat) || 0, validCost);
    preview = `Наша цена: ${q.ourNetPln} нетто · ${q.ourGrossPln} брутто`;
    if (q.rule === "cost-floor") floorNote = "−3% ниже себестоимости: правило −3% не применяется, цена = себестоимость + 20%.";
  } catch {
    preview = "Введите цену вида 299.00";
  }

  return (
    // onSubmit instead of action={...}: React resets a form after an action, which would wipe the owner's input on errors.
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Цена и наличие">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Статус">
              <select name="status" defaultValue={initial.status} className={input}>
                {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label="Узел">
              <select name="assemblyId" defaultValue={initial.assemblyId} className={input}>
                <option value="">— без узла —</option>
                {initial.assemblies.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="Остаток, шт.">
              <input name="stockQty" defaultValue={initial.stockQty} inputMode="numeric" className={input} />
            </Field>
            <Field label={`Цена конкурента нетто, PLN${initial.competitorName ? ` (${initial.competitorName})` : ""}`}>
              <input name="competitorPricePln" value={competitor} onChange={(e) => setCompetitor(e.target.value)} inputMode="decimal" className={input} />
            </Field>
            <Field label="Дата проверки цены конкурента">
              <input type="date" name="competitorCheckedAt" defaultValue={initial.competitorCheckedAt} className={input} />
            </Field>
            <Field label="НДС, %">
              <input name="vatRate" value={vat} onChange={(e) => setVat(e.target.value)} inputMode="numeric" className={input} />
            </Field>
            <Field label="Себестоимость нетто, PLN" hint="Закупка + фрахт + пошлина + брокер. Цена никогда не ниже неё.">
              <input name="landedCostPln" value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" className={input} />
            </Field>
            <div className="col-span-2 rounded bg-zinc-100 px-3 py-2 text-sm">
              <div className="font-medium">{preview}</div>
              {floorNote && <div className="text-xs font-medium text-amber-700">{floorNote}</div>}
              <div className="text-xs text-zinc-500">Сейчас в базе: {initial.priceGrossPln} брутто. Правило: −3% от нетто конкурента, но не ниже себестоимости.</div>
            </div>
          </div>
        </Section>

        <Section title="Характеристики, вес и габариты">
          <div className="grid grid-cols-4 gap-3">
            <Field label="Вес, г"><input name="weightG" defaultValue={initial.weightG} inputMode="numeric" className={input} /></Field>
            <Field label="Длина, мм"><input name="lengthMm" defaultValue={initial.lengthMm} inputMode="numeric" className={input} /></Field>
            <Field label="Ширина, мм"><input name="widthMm" defaultValue={initial.widthMm} inputMode="numeric" className={input} /></Field>
            <Field label="Высота, мм"><input name="heightMm" defaultValue={initial.heightMm} inputMode="numeric" className={input} /></Field>
          </div>
          {initial.attributes.length > 0 ? (
            <div className="grid grid-cols-2 gap-3" data-testid="product-attributes">
              {initial.attributes.map((a) => (
                <Field key={a.id} label={`${a.name}${a.unit ? `, ${a.unit}` : ""}${a.kind === "number" ? " (число)" : ""}`}>
                  <input name={`attr_${a.id}`} defaultValue={a.value} inputMode={a.kind === "number" ? "decimal" : undefined} className={input} />
                </Field>
              ))}
            </div>
          ) : null}
          <p className="text-xs text-zinc-400">Пустое поле: характеристики у товара нет. Список характеристик: <Link href="/admin/attributes" className="underline">Характеристики</Link>.</p>
        </Section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {(["ru", "pl"] as const).map((loc) => (
          <Section key={loc} title={loc === "ru" ? "Карточка на русском" : "Karta po polsku"}>
            <Field label="Название"><input name={`name_${loc}`} defaultValue={initial[loc].name} className={input} /></Field>
            <Field label="Адрес (slug)" hint="Пусто: соберётся из названия и SKU"><input name={`slug_${loc}`} defaultValue={initial[loc].slug} className={`${input} font-mono`} /></Field>
            <Field label="Короткое описание"><textarea name={`short_${loc}`} defaultValue={initial[loc].short} rows={2} className={input} /></Field>
            <Field label="Полное описание"><textarea name={`desc_${loc}`} defaultValue={initial[loc].desc} rows={6} className={input} /></Field>
            <Field label="SEO title" hint="До 70 символов"><input name={`seoTitle_${loc}`} defaultValue={initial[loc].seoTitle} maxLength={70} className={input} /></Field>
            <Field label="SEO description" hint="До 170 символов"><textarea name={`seoDesc_${loc}`} defaultValue={initial[loc].seoDesc} maxLength={170} rows={2} className={input} /></Field>
            {loc === "pl" && <p className="text-xs text-zinc-400">Пустое название на польском удаляет польскую карточку.</p>}
          </Section>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Номера (поиск по номеру)">
          <Field label="OEM" hint="По одному в строке"><textarea name="oem" defaultValue={initial.oem} rows={3} className={area} /></Field>
          <Field label="Кросс-номера (interchange)"><textarea name="interchange" defaultValue={initial.interchange} rows={3} className={area} /></Field>
          <Field label="Артикулы конкурентов"><textarea name="competitorNumbers" defaultValue={initial.competitorNumbers} rows={2} className={area} /></Field>
        </Section>

        <Section title="Связи с другими товарами (SKU)">
          <Field label="Аналоги"><textarea name="analog" defaultValue={initial.analog} rows={2} className={area} /></Field>
          <Field label="Сопутствующие"><textarea name="accessory" defaultValue={initial.accessory} rows={2} className={area} /></Field>
          <Field label="Входит в комплект"><textarea name="kit" defaultValue={initial.kit} rows={2} className={area} /></Field>
          <Field label="Заменяет"><textarea name="replaces" defaultValue={initial.replaces} rows={2} className={area} /></Field>
        </Section>

        <Section title="Совместимость с техникой">
          <p className="text-xs text-zinc-500">Одна деталь может подходить к любому числу моделей: в магазине она появится под каждой из них. Модели и серии: «Марки и серии», «Модели техники».</p>
          <div className="max-h-80 space-y-3 overflow-y-auto" data-testid="compat-models">
            {[...new Set(initial.models.map((m) => m.group))].map((g) => (
              <fieldset key={g}>
                <legend className="text-xs font-semibold text-zinc-500">{g}</legend>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  {initial.models.filter((m) => m.group === g).map((m) => (
                    <label key={m.id} className="flex items-center gap-1.5 text-sm">
                      <input type="checkbox" name="models" value={m.id} defaultChecked={m.checked} />
                      {m.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <Field label="Добавить модели" hint="По одной в строке: Марка|Модель, например Thermo King|SLXi-300. Новую модель потом поставьте в серию в «Моделях техники».">
            <textarea name="newModels" rows={2} className={area} />
          </Field>
        </Section>
      </div>

      <div className="sticky bottom-0 space-y-2 border-t border-zinc-200 bg-zinc-50/95 py-3">
        {state.errors.length > 0 && (
          <ul className="list-disc space-y-1 rounded border border-red-200 bg-red-50 p-3 pl-8 text-sm text-red-800">
            {state.errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
        <div className="flex items-center gap-4">
        <button disabled={pending} className="rounded bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50">
          {pending ? "Сохраняю…" : "Сохранить"}
        </button>
        {state.message && (
          <span className={state.ok ? "text-sm text-green-700" : "text-sm text-red-700"}>{state.message}</span>
        )}
        </div>
      </div>
    </form>
  );
}
