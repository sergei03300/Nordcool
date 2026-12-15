import assert from "node:assert/strict";
import { buildLlmsTxt } from "./llms";

const txt = buildLlmsTxt({
  siteName: "Shop",
  siteUrl: "https://ex.pl",
  facts: ["Delivery in Poland:  InPost\n locker 15 zł"],
  models: [{ path: "/thermo-king/trailer/slxi/slxi-300", make: "Thermo King", modelName: "SLXi-300", count: 12 }, { path: "/x/y/z/e", make: "X", modelName: "Empty", count: 0 }],
  locales: [
    { locale: "pl", tagline: "Części", intro: "Szukaj po OEM.", makes: [{ slug: "thermo-king", name: "Thermo King", count: 5, series: [
      { path: "/thermo-king/trailer/slxi", name: "SLXi", type: "Naczepy", count: 5 }, { path: "/thermo-king/truck/ut", name: "Pusta", type: "Samochody", count: 0 }] }],
      articles: [{ slug: "a1", title: "Jak dobrać", excerpt: "Krótko" }], info: [{ page: "faq", title: "FAQ" }], faq: [{ q: "Pytanie?", a: "Odpowiedź." }] },
    { locale: "ru", tagline: "Запчасти", intro: "Поиск.", makes: [], articles: [], info: [], faq: [] },
  ],
});
assert.ok(txt.startsWith("# Shop\n\n> Części. Szukaj po OEM.\n"));
assert.ok(txt.includes("- Delivery in Poland: InPost locker 15 zł\n"));
assert.ok(txt.includes("- [Katalog](https://ex.pl/pl/catalog)\n- [Thermo King](https://ex.pl/pl/thermo-king): 5\n"));
assert.ok(txt.includes("  - [Thermo King SLXi](https://ex.pl/pl/thermo-king/trailer/slxi): Naczepy, 5\n"));
assert.ok(!txt.includes("Pusta"));
assert.ok(txt.includes("### Pytanie?\n\nOdpowiedź.\n"));
assert.ok(txt.includes("- [Jak dobrać](https://ex.pl/pl/blog/a1): Krótko"));
assert.ok(txt.includes("- [Thermo King SLXi-300](https://ex.pl/pl/thermo-king/trailer/slxi/slxi-300): 12 parts"));
assert.ok(!txt.includes("Empty"));
assert.ok(txt.includes("## Каталог (ru)"));
assert.ok(!txt.includes("## Статьи (ru)"));
console.log("llms tests passed");
