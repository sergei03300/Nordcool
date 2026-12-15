"use client";

import { useSearchParams } from "next/navigation";
import { startTransition, useActionState } from "react";
import { adminLogin, type LoginState } from "./actions";

const input = "w-full rounded border border-zinc-300 px-3 py-2 text-sm";
const ERRORS = {
  bad: "Неверный логин, пароль или код.",
  blocked: "Слишком много неудачных попыток. Подождите 15 минут.",
  not_configured: "Админка выключена: на сервере не задан ADMIN_PASSWORD.",
};

export function LoginForm({ twoFactor }: { twoFactor: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(adminLogin, {});
  const next = useSearchParams().get("next") ?? "";
  return (
    <form className="space-y-3"
      onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
      <input type="hidden" name="next" value={next} />
      <label className="block space-y-1 text-sm"><span className="text-zinc-600">Логин</span><input name="user" autoComplete="username" required defaultValue="admin" className={input} /></label>
      <label className="block space-y-1 text-sm"><span className="text-zinc-600">Пароль</span><input name="password" type="password" autoComplete="current-password" required className={input} /></label>
      {twoFactor && (
        <label className="block space-y-1 text-sm"><span className="text-zinc-600">Код из приложения</span>
          <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className={`${input} font-mono tracking-widest`} />
        </label>
      )}
      {state.error && <p role="alert" className="text-sm text-red-700">{ERRORS[state.error]}</p>}
      <button disabled={pending} className="w-full rounded bg-zinc-900 py-2 text-sm font-medium text-white disabled:opacity-50">Войти</button>
    </form>
  );
}
