"use client";

import { startTransition, useActionState } from "react";
import type { ShopSettings } from "@/lib/shop/settings-shape";
import { DELIVERY_METHODS, type DeliveryMethod } from "@/lib/shop/orders";
import { saveSettings, type SettingsState } from "../settings-actions";

const LABELS: Record<DeliveryMethod, string> = { inpost_locker: "InPost Paczkomat", inpost_courier: "Курьер InPost", pickup: "Самовывоз" };
const input = "rounded border border-zinc-300 px-2 py-1";

export function SettingsForm({ settings }: { settings: ShopSettings }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, { ok: false });
  return (
    <form
      className="space-y-6 rounded border border-zinc-200 bg-white p-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">Доставка (цены с НДС, PLN)</legend>
        {(Object.keys(DELIVERY_METHODS) as DeliveryMethod[]).map((k) => (
          <div key={k} className="flex flex-wrap items-center gap-3">
            <label className="flex w-48 items-center gap-2">
              <input type="checkbox" name={`enabled_${k}`} defaultChecked={settings.delivery.methods[k].enabled} /> {LABELS[k]}
            </label>
            <label className="flex items-center gap-2">
              <span className="sr-only">Цена {LABELS[k]}</span>
              <input name={`price_${k}`} defaultValue={settings.delivery.methods[k].pricePln} inputMode="decimal" className={`${input} w-28`} /> PLN
            </label>
          </div>
        ))}
        <label className="flex flex-wrap items-center gap-2 pt-2">
          Бесплатная доставка от
          <input name="freeFromPln" defaultValue={settings.delivery.freeFromPln ?? ""} inputMode="decimal" placeholder="не действует" className={`${input} w-28`} /> PLN
          <span className="text-xs text-zinc-500">(пусто = нет бесплатной доставки)</span>
        </label>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">Условия</legend>
        <label className="flex flex-wrap items-center gap-2">Срок оплаты переводом <input name="paymentDays" type="number" min={1} max={60} defaultValue={settings.paymentDays} className={`${input} w-20`} /> дней</label>
        <label className="flex flex-wrap items-center gap-2">Отправка товаров в наличии за <input name="shippingDays" defaultValue={settings.shippingDays} placeholder="1–2" className={`${input} w-24`} /> рабочих дней после оплаты</label>
        <label className="flex flex-wrap items-center gap-2">Часы самовывоза <input name="pickupHours" defaultValue={settings.pickupHours} placeholder="pon.–pt. 9:00–17:00" className={`${input} w-64`} /></label>
        <p className="text-xs text-zinc-500">Срок оплаты в правилах магазина (Regulamin §4) написан текстом: при изменении поправьте и его.</p>
      </fieldset>
      {state.errors?.length ? <ul role="alert" className="list-disc pl-5 text-red-700">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul> : null}
      {state.ok && <p role="status" className="text-emerald-700">Сохранено</p>}
      <button disabled={pending} className="rounded bg-zinc-900 px-4 py-1.5 text-white disabled:opacity-50">Сохранить</button>
    </form>
  );
}
