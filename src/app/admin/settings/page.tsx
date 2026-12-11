import { Suspense } from "react";
import { getShopSettings } from "@/lib/shop/settings";
import { SettingsForm } from "./settings-form";

export default function SettingsPage() {
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold">Настройки магазина</h1>
      <p className="text-sm text-zinc-500">Цены доставки и условия сразу применяются в оформлении заказа, письмах и на странице «Доставка и оплата». Реквизиты компании и банковский счёт задаются в настройках сервера (COMPANY_* в .env).</p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Загрузка…</p>}>
        <Loaded />
      </Suspense>
    </div>
  );
}

async function Loaded() {
  return <SettingsForm settings={await getShopSettings()} />;
}
