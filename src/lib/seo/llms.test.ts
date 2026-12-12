import assert from "node:assert/strict";
import { buildLlmsTxt } from "./llms";

const txt = buildLlmsTxt({
  siteName: "Shop",
  siteUrl: "https://ex.pl",
  facts: ["Delivery in Poland:  InPost\n locker 15 zł"],
  models: [{ id: 3, make: "Thermo King", modelName: "SLXi", count: 12 }, { id: 4, make: "X", modelName: "Empty", count: 0 }],
  locales: [
    { locale: "pl", tagline: "Części", intro: "Szukaj po OEM.", categories: [{ slug: "fans", name: "Wentylatory", description: null, count: 5 }, { slug: "none", name: "Pusta", description: null, count: 0 }],
      articles: [{ slug: "a1", title: "Jak dobrać", excerpt: "Krótko" }], info: [{ page: "faq", title: "FAQ" }], faq: [{ q: "Pytanie?", a: "Odpowiedź." }] },
    { locale: "ru", tagline: "Запчасти", intro: "Поиск.", categories: [], articles: [], info: [], faq: [] },
  ],
});
assert.ok(txt.startsWith("# Shop\n\n> Części. Szukaj po OEM.\n"));
assert.ok(txt.includes("- Delivery in Poland: InPost locker 15 zł\n"));
assert.ok(txt.includes("- [Wentylatory](https://ex.pl/pl/c/fans): 5\n"));
assert.ok(!txt.includes("Pusta"));
assert.ok(txt.includes("### Pytanie?\n\nOdpowiedź.\n"));
assert.ok(txt.includes("- [Jak dobrać](https://ex.pl/pl/blog/a1): Krótko"));
assert.ok(txt.includes("- [Thermo King SLXi](https://ex.pl/pl/models/3): 12 parts"));
assert.ok(!txt.includes("Empty"));
assert.ok(txt.includes("## Каталог (ru)"));
assert.ok(!txt.includes("## Статьи (ru)"));
console.log("llms tests passed");
