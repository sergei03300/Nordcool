// Minimal Markdown for articles: headings (##, ###), paragraphs, lists (-, 1.), **bold**, *italic*, `code`, [links](url).
// Produces a plain tree (no HTML strings), so article text can never inject markup.

export type Inline =
  | { t: "text"; v: string }
  | { t: "b" | "i"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "a"; href: string; c: Inline[] };
export type Block =
  | { t: "h2" | "h3"; c: Inline[] }
  | { t: "p"; c: Inline[] }
  | { t: "ul" | "ol"; items: Inline[][] };

const SAFE_URL = /^(https?:\/\/|\/(?!\/))/i;

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (let m; (m = re.exec(src)); ) {
    if (m.index > last) out.push({ t: "text", v: src.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: "b", c: parseInline(m[1]) });
    else if (m[2] !== undefined) out.push({ t: "i", c: parseInline(m[2]) });
    else if (m[3] !== undefined) out.push({ t: "code", v: m[3] });
    else if (SAFE_URL.test(m[5])) out.push({ t: "a", href: m[5], c: parseInline(m[4]) });
    else out.push({ t: "text", v: m[4] });
    last = re.lastIndex;
  }
  if (last < src.length) out.push({ t: "text", v: src.slice(last) });
  return out;
}

export function parseMarkdown(src: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: { t: "ul" | "ol"; items: Inline[][] } | null = null;
  const flush = () => {
    if (para.length) blocks.push({ t: "p", c: parseInline(para.join(" ")) });
    para = [];
    if (list) blocks.push(list);
    list = null;
  };
  for (const raw of src.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    let m: RegExpMatchArray | null;
    if (!line) flush();
    else if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
      flush();
      blocks.push({ t: m[1].length >= 3 ? "h3" : "h2", c: parseInline(m[2]) });
    } else if ((m = line.match(/^(?:[-*]|(\d+)\.)\s+(.*)$/))) {
      const kind = m[1] ? "ol" : "ul";
      if (para.length || (list && list.t !== kind)) flush();
      list ??= { t: kind, items: [] };
      list.items.push(parseInline(m[2]));
    } else {
      if (list) flush();
      para.push(line);
    }
  }
  flush();
  return blocks;
}

/** Plain text of the first paragraph, for excerpts and meta descriptions. */
export function plainText(inl: Inline[]): string {
  return inl.map((x) => ("v" in x ? x.v : plainText(x.c))).join("");
}
