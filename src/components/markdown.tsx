import Link from "next/link";
import { Fragment } from "react";
import { parseMarkdown, type Inline } from "@/lib/markdown";

function Inl({ items }: { items: Inline[] }) {
  return (
    <>
      {items.map((x, i) => {
        switch (x.t) {
          case "text": return <Fragment key={i}>{x.v}</Fragment>;
          case "b": return <strong key={i}><Inl items={x.c} /></strong>;
          case "i": return <em key={i}><Inl items={x.c} /></em>;
          case "code": return <code key={i} className="rounded bg-zinc-100 px-1 font-mono text-sm">{x.v}</code>;
          case "a":
            return x.href.startsWith("/")
              ? <Link key={i} href={x.href} className="text-brand-700 underline"><Inl items={x.c} /></Link>
              : <a key={i} href={x.href} rel="nofollow noopener" target="_blank" className="text-brand-700 underline"><Inl items={x.c} /></a>;
        }
      })}
    </>
  );
}

export function Markdown({ source }: { source: string }) {
  return (
    <div className="space-y-4 leading-relaxed text-zinc-800">
      {parseMarkdown(source).map((b, i) => {
        if ("items" in b) {
          const L = b.t;
          return <L key={i} className={`space-y-1 pl-6 ${L === "ul" ? "list-disc" : "list-decimal"}`}>{b.items.map((it, j) => <li key={j}><Inl items={it} /></li>)}</L>;
        }
        if (b.t === "p") return <p key={i}><Inl items={b.c} /></p>;
        const H = b.t;
        return <H key={i} className={H === "h2" ? "pt-2 text-xl font-semibold" : "pt-1 text-lg font-semibold"}><Inl items={b.c} /></H>;
      })}
    </div>
  );
}
