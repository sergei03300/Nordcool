// Run with: npx tsx src/lib/markdown.test.ts
import assert from "node:assert/strict";
import { parseInline, parseMarkdown } from "./markdown";

const md = parseMarkdown("## Title\n\nLine one\nline two **bold**.\n\n- a\n- b [x](https://e.com)\n1. one\n\n### Sub\n<script>alert(1)</script>");
assert.deepEqual(md.map((b) => b.t), ["h2", "p", "ul", "ol", "h3", "p"]);
assert.deepEqual((md[1] as { c: unknown[] }).c, [{ t: "text", v: "Line one line two " }, { t: "b", c: [{ t: "text", v: "bold" }] }, { t: "text", v: "." }]);
// HTML stays text.
assert.deepEqual((md[5] as { c: unknown[] }).c, [{ t: "text", v: "<script>alert(1)</script>" }]);
// Unsafe links become text.
assert.deepEqual(parseInline("[x](javascript:alert(1))")[0], { t: "text", v: "x" });
assert.deepEqual(parseInline("[x](//evil.com)")[0], { t: "text", v: "x" });
assert.equal((parseInline("[p](/pl/p/abc)")[0] as { href: string }).href, "/pl/p/abc");
console.log("markdown tests passed");
