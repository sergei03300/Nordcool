"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "briholm-cookie-notice-v1";

// Only necessary storage is used now (cart), so this is a notice, not a consent form.
// When analytics or marketing tools are added, replace it with opt-in consent per category.
export function CookieNotice({ text, more, ok, href }: { text: string; more: string; ok: string; href: string }) {
  const [show, setShow] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setShow(!localStorage.getItem(KEY)), []);
  if (!show) return null;
  return (
    <div role="dialog" aria-label="Cookies" aria-live="polite" className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-3xl flex-wrap items-center gap-3 rounded-lg bg-zinc-900 p-4 pr-20 text-sm text-white shadow-lg sm:pr-4">
      <p className="flex-1">{text} <Link href={href} className="underline">{more}</Link></p>
      <button onClick={() => { localStorage.setItem(KEY, "1"); setShow(false); }} className="rounded bg-white px-4 py-1.5 font-medium text-zinc-900">{ok}</button>
    </div>
  );
}
