// llms.txt (https://llmstxt.org): a Markdown map of the shop for AI assistants and AI search.
// Pure function; the route in src/app/llms.txt reads the data. Tested in llms.test.ts.

export interface LlmsLocaleData {
  locale: "pl" | "ru";
  tagline: string;
  intro: string;
  /** Catalog tree: makes with their series (name of the unit type, address and number of parts). */
  makes: { slug: string; name: string; count: number; series: { path: string; name: string; type: string; count: number }[] }[];
  articles: { slug: string; title: string; excerpt: string | null }[];
  info: { page: string; title: string }[];
  faq: { q: string; a: string }[];
}

export interface LlmsData {
  siteName: string;
  siteUrl: string;
  facts: string[];
  /** Unit models with their tree address without the locale, e.g. /thermo-king/trailer/slxi/slxi-300. */
  models: { path: string; make: string; modelName: string; count: number }[];
  locales: LlmsLocaleData[];
}

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

export function buildLlmsTxt(d: LlmsData): string {
  const u = (path: string) => `${d.siteUrl}${path}`;
  const pl = d.locales.find((l) => l.locale === "pl") ?? d.locales[0];
  const out: string[] = [
    `# ${d.siteName}`,
    "",
    `> ${oneLine(pl.tagline)}. ${oneLine(pl.intro)}`,
    "",
    "Online shop in Poland (languages: Polish, Russian). Replacement parts for transport refrigeration units: compressors, fans, sensors, valves, filters, belts and other spare parts, searchable by OEM number and by unit model.",
    "",
    ...d.facts.map((f) => `- ${oneLine(f)}`),
    "",
  ];
  for (const l of d.locales) {
    const L = l.locale === "ru" ? { cat: "Каталог", info: "Информация", faq: "Вопросы и ответы", blog: "Статьи" } : { cat: "Katalog", info: "Informacje", faq: "Najczęstsze pytania", blog: "Artykuły" };
    out.push(`## ${L.cat} (${l.locale})`, "");
    out.push(`- [${L.cat}](${u(`/${l.locale}/catalog`)})`);
    for (const m of l.makes) {
      out.push(`- [${oneLine(m.name)}](${u(`/${l.locale}/${m.slug}`)}): ${m.count}`);
      for (const sr of m.series.filter((x) => x.count > 0)) {
        out.push(`  - [${oneLine(m.name)} ${oneLine(sr.name)}](${u(`/${l.locale}${sr.path}`)}): ${oneLine(sr.type)}, ${sr.count}`);
      }
    }
    out.push("", `## ${L.info} (${l.locale})`, "");
    for (const i of l.info) out.push(`- [${i.title}](${u(`/${l.locale}/info/${i.page}`)})`);
    out.push(`- [${l.locale === "ru" ? "Контакты" : "Kontakt"}](${u(`/${l.locale}/contact`)})`);
    if (l.faq.length) {
      out.push("", `## ${L.faq} (${l.locale})`, "");
      for (const f of l.faq) out.push(`### ${oneLine(f.q)}`, "", oneLine(f.a), "");
      if (out[out.length - 1] === "") out.pop();
    }
    if (l.articles.length) {
      out.push("", `## ${L.blog} (${l.locale})`, "");
      for (const a of l.articles) out.push(`- [${oneLine(a.title)}](${u(`/${l.locale}/blog/${a.slug}`)})${a.excerpt ? `: ${oneLine(a.excerpt)}` : ""}`);
    }
    out.push("");
  }
  const models = d.models.filter((m) => m.count > 0);
  if (models.length) {
    out.push("## Unit models / Modele agregatów", "");
    for (const m of models) out.push(`- [${m.make} ${m.modelName}](${u(`/pl${m.path}`)}): ${m.count} parts`);
    out.push("");
  }
  out.push("## Optional", "", `- [Sitemap](${u("/sitemap.xml")}): every product page in both languages`, "");
  return out.join("\n");
}
