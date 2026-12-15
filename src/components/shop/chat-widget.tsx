"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { useCart } from "@/components/shop/cart-context";
import type { Dictionary } from "@/i18n/dictionaries";
import { parseMarkdown, type Inline } from "@/lib/markdown";

// Chat with the shop assistant. Shown only when the server says the assistant is configured (GET /api/chat).
// The conversation is kept in this browser (localStorage); the assistant keeps its own memory per visitor.

interface Summary {
  items: { sku: string; name: string; quantity: number; unitPricePln: string }[];
  deliveryMethod: string;
  paymentMethod: string;
  address: Record<string, string> | null;
  fullName: string;
  phone: string;
  companyName: string | null;
  nip: string | null;
  subtotalPln: string;
  deliveryPln: string;
  totalPln: string;
}
type Proposal = { token: string; summary: Summary; state: "open" | "busy" | "done" | "cancelled"; error?: string };
type Msg = { role: "user" | "assistant"; text: string; proposal?: Proposal; orderUrl?: string; error?: boolean };

const KEY = "briholm-chat-v1";
const MAX_KEPT = 40;

type Labels = Dictionary["chat"] & {
  deliveryMethods: Record<string, string>;
  paymentMethods: Record<string, string>;
  subtotal: string;
  deliveryCost: string;
  total: string;
};

function load(): { threadId?: string; messages: Msg[] } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { threadId: typeof v.threadId === "string" ? v.threadId : undefined, messages: Array.isArray(v.messages) ? v.messages : [] };
  } catch {
    return { messages: [] };
  }
}

const money = (locale: string, v: string) => new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "pl-PL", { style: "currency", currency: "PLN" }).format(Number(v));

function Inl({ items, origin }: { items: Inline[]; origin: string }) {
  return (
    <>
      {items.map((x, i) => {
        switch (x.t) {
          case "text": return <Fragment key={i}>{x.v}</Fragment>;
          case "b": return <strong key={i}><Inl items={x.c} origin={origin} /></strong>;
          case "i": return <em key={i}><Inl items={x.c} origin={origin} /></em>;
          case "code": return <code key={i} className="rounded bg-zinc-100 px-1 font-mono text-xs">{x.v}</code>;
          case "a": {
            // Links to this shop open in the same tab; anything else in a new one.
            const local = x.href.startsWith("/") ? x.href : x.href.startsWith(origin + "/") ? x.href.slice(origin.length) : null;
            return local
              ? <Link key={i} href={local} className="text-brand-700 underline"><Inl items={x.c} origin={origin} /></Link>
              : <a key={i} href={x.href} rel="nofollow noopener" target="_blank" className="text-brand-700 underline"><Inl items={x.c} origin={origin} /></a>;
          }
        }
      })}
    </>
  );
}

function Text({ source }: { source: string }) {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return (
    <div className="space-y-2">
      {parseMarkdown(source).map((b, i) => {
        if ("items" in b) {
          const L = b.t;
          return <L key={i} className={`space-y-1 pl-5 ${L === "ul" ? "list-disc" : "list-decimal"}`}>{b.items.map((it, j) => <li key={j}><Inl items={it} origin={origin} /></li>)}</L>;
        }
        return b.t === "p" ? <p key={i}><Inl items={b.c} origin={origin} /></p> : <p key={i} className="font-semibold"><Inl items={b.c} origin={origin} /></p>;
      })}
    </div>
  );
}

export function ChatWidget({ locale, t, termsHref }: { locale: string; t: Labels; termsHref: string }) {
  const cart = useCart();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [threadId, setThreadId] = useState<string | undefined>();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/chat").then((r) => r.json()).then((d) => setEnabled(!!d.enabled)).catch(() => {});
    const saved = load();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessages(saved.messages);
    setThreadId(saved.threadId);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    try { localStorage.setItem(KEY, JSON.stringify({ threadId, messages: messages.slice(-MAX_KEPT) })); } catch {}
  }, [enabled, threadId, messages]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);

  if (!enabled) return null;

  const patchProposal = (idx: number, p: Partial<Proposal>, extra: Partial<Msg> = {}) =>
    setMessages((m) => m.map((x, i) => (i === idx && x.proposal ? { ...x, ...extra, proposal: { ...x.proposal, ...p } } : x)));

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text, threadId, locale, cart: cart.lines, page: window.location.pathname }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessages((m) => [...m, { role: "assistant", text: res.status === 429 ? t.rateLimited : t.error, error: true }]);
        return;
      }
      setThreadId(d.threadId);
      setMessages((m) => [...m, {
        role: "assistant",
        text: d.text || "…",
        proposal: d.proposal ? { token: d.proposal.token, summary: d.proposal.summary, state: "open" } : undefined,
      }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", text: t.error, error: true }]);
    } finally {
      setBusy(false);
    }
  }

  async function confirm(idx: number) {
    const p = messages[idx]?.proposal;
    if (!p || p.state !== "open") return;
    patchProposal(idx, { state: "busy", error: undefined });
    try {
      const res = await fetch("/api/chat/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ proposalToken: p.token }) });
      const d = await res.json().catch(() => ({}));
      if (d.ok) {
        patchProposal(idx, { state: "done", token: "" }, { orderUrl: d.url });
        setMessages((m) => [...m, { role: "assistant", text: t.placed.replace("{number}", d.number), orderUrl: d.url }]);
      } else {
        const key = (d.message ?? "other") as keyof typeof t.confirmErrors;
        patchProposal(idx, { state: key === "already_used" ? "done" : "open", error: t.confirmErrors[key] ?? t.confirmErrors.other });
      }
    } catch {
      patchProposal(idx, { state: "open", error: t.confirmErrors.other });
    }
  }

  function reset() {
    setMessages([]);
    setThreadId(undefined);
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t.open}
          data-testid="chat-open"
          className="fixed bottom-4 right-4 z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg hover:bg-brand-900 focus:outline-none focus:ring-4 focus:ring-brand-100"
        >
          <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 5h16v11H8l-4 4z" /><path d="M8 9h8M8 12h5" /></svg>
        </button>
      )}
      {open && (
        <section
          role="dialog"
          aria-label={t.title}
          data-testid="chat-panel"
          className="fixed inset-0 z-[60] flex flex-col bg-white shadow-2xl sm:inset-auto sm:bottom-4 sm:right-4 sm:h-[600px] sm:max-h-[calc(100svh-2rem)] sm:w-[390px] sm:rounded-xl sm:border sm:border-zinc-200"
        >
          <header className="flex items-center gap-3 bg-brand-900 px-4 py-3 text-white sm:rounded-t-xl">
            <div className="flex-1">
              <p className="font-semibold">{t.title}</p>
              <p className="text-xs text-white/70">{t.subtitle}</p>
            </div>
            {messages.length > 0 && (
              <button type="button" onClick={reset} className="rounded px-2 py-1 text-xs text-white/80 hover:bg-white/10">{t.newChat}</button>
            )}
            <button type="button" onClick={() => setOpen(false)} aria-label={t.close} className="rounded p-1 hover:bg-white/10">
              <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-zinc-50 px-3 py-4 text-sm" aria-live="polite">
            <div className="max-w-[85%] rounded-lg bg-white px-3 py-2 text-zinc-800 shadow-sm">{t.hello}</div>
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                <div className={m.role === "user"
                  ? "max-w-[85%] whitespace-pre-wrap rounded-lg bg-brand-700 [overflow-wrap:anywhere] px-3 py-2 text-white"
                  : `max-w-[92%] rounded-lg px-3 py-2 shadow-sm [overflow-wrap:anywhere] ${m.error ? "bg-red-50 text-red-800" : "bg-white text-zinc-800"}`}>
                  {m.role === "user" ? m.text : <Text source={m.text} />}
                  {m.orderUrl && !m.proposal && (
                    <a href={m.orderUrl} className="mt-2 inline-block font-medium text-brand-700 underline">{t.openOrder}</a>
                  )}
                </div>
                {m.proposal && m.proposal.state !== "cancelled" && (
                  <ProposalCard p={m.proposal} t={t} locale={locale} termsHref={termsHref} onConfirm={() => confirm(i)} onCancel={() => {
                    patchProposal(i, { state: "cancelled", token: "" });
                    setMessages((ms) => [...ms, { role: "assistant", text: t.cancelled }]);
                  }} />
                )}
              </div>
            ))}
            {busy && <div className="w-fit rounded-lg bg-white px-3 py-2 text-zinc-500 shadow-sm">{t.thinking}</div>}
          </div>

          <form onSubmit={send} className="border-t border-zinc-200 p-3">
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                rows={1}
                maxLength={2000}
                placeholder={t.placeholder}
                aria-label={t.placeholder}
                data-testid="chat-input"
                className="max-h-32 min-h-10 flex-1 resize-none rounded-lg border border-zinc-300 px-3 py-2 text-base focus:border-brand-600 focus:outline-none sm:text-sm"
              />
              <button type="submit" disabled={busy || !input.trim()} className="h-10 rounded-lg bg-brand-700 px-4 text-sm font-medium text-white disabled:opacity-50">{t.send}</button>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-zinc-500">{t.ai}</p>
          </form>
        </section>
      )}
    </>
  );
}

function ProposalCard({ p, t, locale, termsHref, onConfirm, onCancel }: {
  p: Proposal; t: Labels; locale: string; termsHref: string; onConfirm: () => void; onCancel: () => void;
}) {
  const s = p.summary;
  const addr = s.address
    ? s.address.lockerId ? `${t.locker} ${s.address.lockerId}` : [s.address.street, `${s.address.postcode ?? ""} ${s.address.city ?? ""}`.trim()].filter(Boolean).join(", ")
    : null;
  return (
    <div className="mt-2 max-w-[92%] rounded-lg border-2 border-brand-600 bg-white p-3 text-zinc-800 shadow-sm" data-testid="chat-proposal">
      <p className="mb-2 font-semibold">{t.confirmTitle}</p>
      <ul className="space-y-1">
        {s.items.map((it) => (
          <li key={it.sku} className="flex justify-between gap-2">
            <span>{it.name} <span className="text-zinc-500">({it.sku}) × {it.quantity} {t.qty}</span></span>
            <span className="whitespace-nowrap">{money(locale, String(Number(it.unitPricePln) * it.quantity))}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-2 space-y-0.5 border-t border-zinc-200 pt-2 text-zinc-600">
        <div className="flex justify-between"><dt>{t.subtotal}</dt><dd>{money(locale, s.subtotalPln)}</dd></div>
        <div className="flex justify-between gap-2"><dt>{t.deliveryCost}: {t.deliveryMethods[s.deliveryMethod] ?? s.deliveryMethod}</dt><dd>{money(locale, s.deliveryPln)}</dd></div>
        <div className="flex justify-between font-semibold text-zinc-900"><dt>{t.total}</dt><dd>{money(locale, s.totalPln)}</dd></div>
      </dl>
      <p className="mt-2 text-zinc-600">{t.paymentMethods[s.paymentMethod] ?? s.paymentMethod}</p>
      <p className="text-zinc-600">{s.fullName}, {s.phone}{s.companyName ? `, ${s.companyName}` : ""}{s.nip ? `, NIP ${s.nip}` : ""}</p>
      {addr && <p className="text-zinc-600">{addr}</p>}
      {p.error && <p className="mt-2 rounded bg-red-50 px-2 py-1 text-red-800">{p.error}</p>}
      {p.state === "done" ? null : (
        <>
          <p className="mt-2 text-[11px] text-zinc-500">{t.termsNote} <Link href={termsHref} className="underline">{t.terms}</Link>.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={onConfirm} disabled={p.state !== "open"} data-testid="chat-confirm" className="flex-1 rounded-lg bg-brand-700 px-3 py-2 font-medium text-white disabled:opacity-60">
              {p.state === "busy" ? t.confirming : t.confirm}
            </button>
            <button type="button" onClick={onCancel} disabled={p.state !== "open"} className="rounded-lg border border-zinc-300 px-3 py-2">{t.cancel}</button>
          </div>
        </>
      )}
    </div>
  );
}
