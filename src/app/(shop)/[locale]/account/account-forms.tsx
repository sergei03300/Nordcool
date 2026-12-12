"use client";

import { startTransition, useActionState } from "react";
import type { ShopLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import {
  changePassword, deleteAccount, login, register, requestPasswordReset, resetPassword, updateProfile, type AccountState,
} from "@/lib/shop/account-actions";

type A = Dictionary["account"];
const input = "w-full rounded-md border px-3 py-2 text-sm outline-none focus:border-brand-600";
const initial: AccountState = { ok: false };

function Field({ name, label, state, ...props }: { name: string; label: string; state: AccountState } & React.InputHTMLAttributes<HTMLInputElement>) {
  const bad = state.field === name;
  return (
    <label className="block space-y-1 text-sm">
      <span className="text-zinc-600">{label}</span>
      <input name={name} aria-invalid={bad || undefined} {...props} className={`${input} ${bad ? "border-red-500 bg-red-50" : "border-zinc-300"}`} />
    </label>
  );
}

function Message({ state, a, okText }: { state: AccountState; a: A; okText?: string }) {
  if (state.error) return <p role="alert" className="text-sm text-red-700">{a.errors[state.error as keyof A["errors"]] ?? state.error}</p>;
  if (state.ok && okText) return <p role="status" className="text-sm text-emerald-700">{okText}</p>;
  return null;
}

// Submit through a transition so React does not reset the fields after an error.
function submitWith(action: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
}

const button = "rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50";

export function LoginForm({ locale, a, next }: { locale: ShopLocale; a: A; next: string }) {
  const [state, action, pending] = useActionState(login, initial);
  return (
    <form onSubmit={submitWith(action)} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      <Field name="email" label={a.email} type="email" autoComplete="email" required state={state} />
      <Field name="password" label={a.password} type="password" autoComplete="current-password" required state={state} />
      <Message state={state} a={a} />
      <button disabled={pending} className={`${button} w-full`}>{a.loginButton}</button>
    </form>
  );
}

export function RegisterForm({ locale, a, next, privacyLabel }: { locale: ShopLocale; a: A; next: string; privacyLabel: string }) {
  const [state, action, pending] = useActionState(register, initial);
  return (
    <form onSubmit={submitWith(action)} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      <Field name="fullName" label={a.fullName} autoComplete="name" required state={state} />
      <Field name="email" label={a.email} type="email" autoComplete="email" required state={state} />
      <Field name="password" label={a.password} type="password" autoComplete="new-password" minLength={8} required state={state} />
      <Field name="password2" label={a.password2} type="password" autoComplete="new-password" minLength={8} required state={state} />
      <label className={`flex gap-2 text-sm ${state.field === "acceptPrivacy" ? "text-red-700" : "text-zinc-600"}`}>
        <input type="checkbox" name="acceptPrivacy" value="yes" className="mt-0.5" />
        <span>
          {a.acceptPrivacy.split("{privacy}").flatMap((part, i) => i === 0 ? [part] : [
            <a key={i} href={`/${locale}/legal/privacy`} target="_blank" className="underline">{privacyLabel}</a>, part,
          ])}
        </span>
      </label>
      <Message state={state} a={a} />
      <button disabled={pending} className={`${button} w-full`}>{a.registerButton}</button>
    </form>
  );
}

export interface ProfileData {
  fullName: string; email: string; phone: string; companyName: string; nip: string;
  street: string; postcode: string; city: string; lockerId: string;
}

export function ProfileForm({ locale, a, c, labels }: {
  locale: ShopLocale; a: A; c: ProfileData;
  labels: { phone: string; company: string; nip: string; street: string; postcode: string; city: string; lockerId: string };
}) {
  const [state, action, pending] = useActionState(updateProfile, initial);
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" data-testid="profile-form">
      <input type="hidden" name="locale" value={locale} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field name="fullName" label={a.fullName} defaultValue={c.fullName} autoComplete="name" state={state} />
        <Field name="email" label={a.email} defaultValue={c.email} disabled state={state} />
        <Field name="phone" label={labels.phone} defaultValue={c.phone} type="tel" autoComplete="tel" state={state} />
        <Field name="companyName" label={labels.company} defaultValue={c.companyName} autoComplete="organization" state={state} />
        <Field name="nip" label={labels.nip} defaultValue={c.nip} inputMode="numeric" state={state} />
      </div>
      <fieldset className="grid gap-4 md:grid-cols-3">
        <legend className="mb-2 text-sm font-medium">{a.address}</legend>
        <div className="md:col-span-3"><Field name="street" label={labels.street} defaultValue={c.street} autoComplete="street-address" state={state} /></div>
        <Field name="postcode" label={labels.postcode} defaultValue={c.postcode} placeholder="00-001" autoComplete="postal-code" state={state} />
        <div className="md:col-span-2"><Field name="city" label={labels.city} defaultValue={c.city} autoComplete="address-level2" state={state} /></div>
        <Field name="lockerId" label={labels.lockerId} defaultValue={c.lockerId} placeholder="WAW01M" state={state} />
      </fieldset>
      <Message state={state} a={a} okText={a.saved} />
      <button disabled={pending} className={button}>{a.save}</button>
    </form>
  );
}

export function PasswordForm({ a }: { a: A }) {
  const [state, action, pending] = useActionState(changePassword, initial);
  return (
    <form onSubmit={(e) => { submitWith(action)(e); }} className="space-y-4" data-testid="password-form">
      <Field name="currentPassword" label={a.currentPassword} type="password" autoComplete="current-password" required state={state} />
      <Field name="newPassword" label={a.newPassword} type="password" autoComplete="new-password" minLength={8} required state={state} />
      <Message state={state} a={a} okText={a.passwordChanged} />
      <button disabled={pending} className={button}>{a.changePassword}</button>
    </form>
  );
}

export function DeleteAccountForm({ locale, a }: { locale: ShopLocale; a: A }) {
  const [state, action, pending] = useActionState(deleteAccount, initial);
  return (
    <form onSubmit={submitWith(action)} className="space-y-3" data-testid="delete-form">
      <input type="hidden" name="locale" value={locale} />
      <p className="text-sm text-zinc-600">{a.deleteNote}</p>
      <Field name="currentPassword" label={a.currentPassword} type="password" autoComplete="current-password" required state={state} />
      <Message state={state} a={a} />
      <button disabled={pending} className="rounded-md border border-red-300 px-4 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50">{a.deleteButton}</button>
    </form>
  );
}

export function ForgotForm({ locale, a }: { locale: ShopLocale; a: A }) {
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  if (state.ok) return <p role="status" className="rounded-md bg-emerald-50 p-4 text-sm text-emerald-900">{a.forgotSent}</p>;
  return (
    <form onSubmit={submitWith(action)} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <Field name="email" label={a.email} type="email" autoComplete="email" required state={state} />
      <Message state={state} a={a} />
      <button disabled={pending} className={`${button} w-full`}>{a.forgotButton}</button>
    </form>
  );
}

export function ResetForm({ locale, a, token }: { locale: ShopLocale; a: A; token: string }) {
  const [state, action, pending] = useActionState(resetPassword, initial);
  return (
    <form onSubmit={submitWith(action)} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="token" value={token} />
      <Field name="password" label={a.newPassword} type="password" autoComplete="new-password" minLength={8} required state={state} />
      <Field name="password2" label={a.password2} type="password" autoComplete="new-password" minLength={8} required state={state} />
      <Message state={state} a={a} />
      <button disabled={pending} className={`${button} w-full`}>{a.resetButton}</button>
    </form>
  );
}
