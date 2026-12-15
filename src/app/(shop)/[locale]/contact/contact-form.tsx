"use client";

import { useSearchParams } from "next/navigation";
import { startTransition, useActionState, useEffect } from "react";
import type { ShopLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { sendContactMessage, type ContactState } from "@/lib/shop/contact-actions";
import { track } from "@/lib/analytics";

type C = Dictionary["contact"];
const input = "w-full rounded-md border px-3 py-2 text-sm outline-none focus:border-brand-600";

export function ContactForm({ locale, c, privacyLabel }: { locale: ShopLocale; c: C; privacyLabel: string }) {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactMessage, { ok: false });
  const sku = (useSearchParams().get("sku") ?? "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 64);
  useEffect(() => { if (state.ok) track("Contact"); }, [state.ok]);
  if (state.ok) return <p role="status" className="rounded-md bg-emerald-50 p-4 text-emerald-900" data-testid="contact-sent">{c.sent}</p>;
  const bad = (k: string) => state.errors?.includes(k);
  const cls = (k: string) => `${input} ${bad(k) ? "border-red-500 bg-red-50" : "border-zinc-300"}`;
  const [before, after] = c.privacy.split("{privacy}");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1 text-sm"><span className="text-zinc-600">{c.name} *</span><input name="name" autoComplete="name" required aria-invalid={bad("name") || undefined} className={cls("name")} /></label>
        <label className="block space-y-1 text-sm"><span className="text-zinc-600">{c.yourEmail} *</span><input name="email" type="email" autoComplete="email" required aria-invalid={bad("email") || undefined} className={cls("email")} /></label>
        <label className="block space-y-1 text-sm"><span className="text-zinc-600">{c.yourPhone}</span><input name="phone" type="tel" autoComplete="tel" className={cls("phone")} /></label>
        <label className="block space-y-1 text-sm"><span className="text-zinc-600">{c.order}</span><input name="orderNumber" placeholder="NC-…" className={cls("orderNumber")} /></label>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="text-zinc-600">{c.message} *</span>
        <textarea name="message" rows={6} defaultValue={sku ? c.aboutPart.replace("{sku}", sku) : undefined} required minLength={10} maxLength={5000} aria-invalid={bad("message") || undefined} aria-describedby="contact-hint" className={cls("message")} />
        <span id="contact-hint" className="block text-xs text-zinc-500">{c.messageHint}</span>
      </label>
      <label className={`flex gap-2 text-xs ${bad("privacy") ? "text-red-700" : "text-zinc-600"}`}>
        <input type="checkbox" name="privacy" value="yes" className="mt-0.5" />
        <span>{before}<a href={`/${locale}/legal/privacy`} target="_blank" className="underline">{privacyLabel}</a>{after}</span>
      </label>
      {state.errors?.length ? (
        <ul role="alert" className="text-sm text-red-700">{state.errors.map((e) => <li key={e}>{c.errors[e as keyof C["errors"]] ?? e}</li>)}</ul>
      ) : null}
      <button disabled={pending} className="rounded-md bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">{pending ? "…" : c.send}</button>
    </form>
  );
}
