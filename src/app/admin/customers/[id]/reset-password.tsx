"use client";

import { useActionState } from "react";
import { resetCustomerPassword, type ResetState } from "../../customer-actions";

export function ResetPassword({ id }: { id: number }) {
  const [state, action, pending] = useActionState(() => resetCustomerPassword(id), {} as ResetState);
  return (
    <form action={action} onSubmit={(e) => { if (!confirm("Сбросить пароль покупателя? Он выйдет со всех устройств.")) e.preventDefault(); }} className="space-y-2">
      <button disabled={pending} className="rounded border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50">Сбросить пароль</button>
      {state.password && (
        <p className="rounded bg-amber-50 p-2 text-sm">
          Временный пароль: <code className="font-mono font-semibold" data-testid="temp-password">{state.password}</code><br />
          Покажется только один раз. Передайте его покупателю и попросите сменить в кабинете.
        </p>
      )}
    </form>
  );
}
