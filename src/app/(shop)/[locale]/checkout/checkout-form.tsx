"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useCart } from "@/components/shop/cart-context";
import { useCartProducts } from "@/components/shop/use-cart-products";
import type { ShopLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { placeOrder, type CheckoutInput } from "@/lib/shop/actions";
import { deliveryPriceGrosz, DELIVERY_METHODS, orderTotals, type DeliveryMethod, type DeliveryPricing } from "@/lib/shop/orders";
import { groszToPln, plnToGrosz } from "@/lib/pricing";
import { formatPln } from "@/lib/shop/format";
import { paymentAllowed, paymentMethodsFor, type PaymentMethod } from "@/lib/shop/payments";
import { track } from "@/lib/analytics";

const input = "w-full rounded-md border px-3 py-2 text-sm outline-none focus:border-brand-600";

export interface CheckoutProfile {
  email: string; fullName: string; phone: string; companyName: string; nip: string;
  street: string; postcode: string; city: string; lockerId: string;
}

export function CheckoutForm({ locale, t, profile, pricing }: { locale: ShopLocale; t: Dictionary; profile: CheckoutProfile | null; pricing: DeliveryPricing }) {
  const router = useRouter();
  const { clear } = useCart();
  const { lines, products, loading } = useCartProducts(locale);
  const enabled = (Object.keys(DELIVERY_METHODS) as DeliveryMethod[]).filter((k) => pricing.methods[k].enabled);
  const [method, setMethod] = useState<DeliveryMethod>(enabled[0] ?? "inpost_locker");
  const [chosenPayment, setPayment] = useState<PaymentMethod>("bank_transfer");
  // A payment that does not fit the delivery (pay at pickup with a courier) falls back to bank transfer.
  const payment: PaymentMethod = paymentAllowed(chosenPayment, method) ? chosenPayment : "bank_transfer";
  const [bad, setBad] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [placed, setPlaced] = useState(false);

  const byId = new Map((products ?? []).map((p) => [p.id, p]));
  const priced = lines.filter((l) => byId.has(l.id)).map((l) => ({ ...l, p: byId.get(l.id)! }));
  const empty = !loading && !placed && priced.length === 0;
  // Nothing to order: back to the cart. Not after a successful order, which empties the cart on purpose.
  useEffect(() => { if (empty) router.replace(`/${locale}/cart`); }, [empty, locale, router]);

  if (loading || placed || empty) return <div className="h-60 animate-pulse rounded-lg bg-zinc-100" />;
  const totals = orderTotals(priced.map((l) => ({ unitPricePln: l.p.priceGrossPln, quantity: l.qty })), method, pricing);
  const subtotalGrosz = plnToGrosz(totals.subtotalPln);
  const m = DELIVERY_METHODS[method];
  const field = (name: keyof CheckoutInput, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block space-y-1 text-sm">
      <span className="text-zinc-600">{label}</span>
      <input name={name} defaultValue={profile?.[name as keyof CheckoutProfile]} {...props} className={`${input} ${bad.includes(name) ? "border-red-500 bg-red-50" : "border-zinc-300"}`} />
    </label>
  );

  return (
    <form
      className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const data = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)])) as unknown as CheckoutInput;
        start(async () => {
          const res = await placeOrder({ ...data, locale, deliveryMethod: method, paymentMethod: payment, lines: priced.map((l) => ({ id: l.id, qty: l.qty })) });
          if (res.ok) {
            setPlaced(true);
            track("Order", { delivery: method, payment });
            clear();
            router.push(`/${locale}/order/${res.number}`);
          } else {
            setBad(res.fields);
            setError(res.message === "too_many" ? t.checkout.tooMany : t.checkout.required);
          }
        });
      }}
    >
      <div className="space-y-8">
        <fieldset className="grid gap-4 md:grid-cols-2">
          <legend className="mb-3 text-lg font-semibold">{t.checkout.contact}</legend>
          {profile ? (
            <p className="text-sm text-zinc-500 md:col-span-2">{t.account.signedInAs} {profile.email}</p>
          ) : (
            <p className="text-sm text-zinc-500 md:col-span-2">
              <Link href={`/${locale}/account/login?next=${encodeURIComponent(`/${locale}/checkout`)}`} className="text-brand-700 underline">{t.account.loginButton}</Link>
              {" · "}{t.account.guestNote}
            </p>
          )}
          {field("fullName", `${t.checkout.fullName} *`, { autoComplete: "name" })}
          {field("email", `${t.checkout.email} *`, { type: "email", autoComplete: "email", readOnly: Boolean(profile) })}
          {field("phone", `${t.checkout.phone} *`, { type: "tel", autoComplete: "tel" })}
          {field("companyName", t.checkout.company, { autoComplete: "organization" })}
          {field("nip", t.checkout.nip, { inputMode: "numeric" })}
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="mb-3 text-lg font-semibold">{t.checkout.delivery}</legend>
          {enabled.map((k) => (
            <label key={k} className={`flex cursor-pointer items-center justify-between rounded-md border p-3 ${method === k ? "border-brand-600 bg-brand-50" : "border-zinc-300"}`}>
              <span className="flex items-center gap-3">
                <input type="radio" name="deliveryMethodRadio" checked={method === k} onChange={() => setMethod(k)} />
                {t.checkout.deliveryMethods[k]}
              </span>
              <span className="text-sm">{formatPln(locale, groszToPln(deliveryPriceGrosz(k, subtotalGrosz, pricing)))}</span>
            </label>
          ))}
          {pricing.freeFromPln !== null && subtotalGrosz < plnToGrosz(pricing.freeFromPln) && (
            <p className="text-xs text-zinc-500" data-testid="free-delivery-hint">{t.checkout.freeFrom.replace("{sum}", formatPln(locale, pricing.freeFromPln))}</p>
          )}
          {m.needsLocker && field("lockerId", `${t.checkout.lockerId} *`, { placeholder: "WAW01M" })}
          {m.needsAddress && (
            <div className="grid gap-4 md:grid-cols-3">
              <div className="md:col-span-3">{field("street", `${t.checkout.street} *`, { autoComplete: "street-address" })}</div>
              {field("postcode", `${t.checkout.postcode} *`, { placeholder: "00-001", autoComplete: "postal-code" })}
              <div className="md:col-span-2">{field("city", `${t.checkout.city} *`, { autoComplete: "address-level2" })}</div>
            </div>
          )}
        </fieldset>
        <fieldset className="space-y-3" data-testid="payment-methods">
          <legend className="mb-3 text-lg font-semibold">{t.checkout.payment}</legend>
          {paymentMethodsFor(method).map((k) => (
            <label key={k} className={`block cursor-pointer rounded-md border p-3 ${payment === k ? "border-brand-600 bg-brand-50" : "border-zinc-300"}`}>
              <span className="flex items-center gap-3">
                <input type="radio" name="paymentMethodRadio" checked={payment === k} onChange={() => setPayment(k)} />
                {t.checkout.paymentMethods[k]}
              </span>
              <span className="mt-1 block pl-7 text-xs text-zinc-600">{t.checkout.paymentHints[k]}</span>
            </label>
          ))}
          {bad.includes("paymentMethod") && <p className="text-sm text-red-700">{t.checkout.required}</p>}
        </fieldset>
        {profile && (
          <label className="flex items-center gap-2 text-sm text-zinc-600">
            <input type="checkbox" name="saveToProfile" value="yes" defaultChecked />
            {t.account.saveToProfile}
          </label>
        )}
      </div>
      <aside className="h-fit space-y-3 rounded-lg bg-zinc-50 p-5 text-sm">
        <h2 className="text-lg font-semibold">{t.checkout.summary}</h2>
        <ul className="divide-y divide-zinc-200">
          {priced.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 py-2">
              <span className="min-w-0 truncate">{l.qty} × {l.p.name}</span>
              <span className="shrink-0">{formatPln(locale, l.p.priceGrossPln)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between"><span>{t.checkout.subtotal}</span><span>{formatPln(locale, totals.subtotalPln)}</span></div>
        <div className="flex justify-between"><span>{t.checkout.deliveryCost}</span><span>{formatPln(locale, totals.deliveryPln)}</span></div>
        <div className="flex justify-between border-t pt-3 text-lg font-semibold"><span>{t.checkout.total}</span><span>{formatPln(locale, totals.totalPln)}</span></div>
        <label className={`flex gap-2 text-xs ${bad.includes("acceptTerms") ? "text-red-700" : "text-zinc-600"}`}>
          <input type="checkbox" name="acceptTerms" value="yes" className="mt-0.5" />
          <span>
            {t.checkout.accept.split(/(\{terms\}|\{privacy\})/).map((part, i) =>
              part === "{terms}" ? <a key={i} href={`/${locale}/legal/terms`} target="_blank" className="underline">{t.legal.terms}</a>
              : part === "{privacy}" ? <a key={i} href={`/${locale}/legal/privacy`} target="_blank" className="underline">{t.legal.privacy}</a>
              : <span key={i}>{part}</span>)}
          </span>
        </label>
        {error && <p className="text-red-700">{error}</p>}
        <button disabled={pending} className="w-full rounded-md bg-brand-600 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-50">{pending ? "…" : t.checkout.submit}</button>
        <p className="text-xs text-zinc-500">{t.checkout.terms}</p>
      </aside>
    </form>
  );
}
