// DEMO DATA ONLY. The catalog is virtual until the owner loads real supplier price lists.
// Fills the database (after `npm run catalog:import`) with what the storefront needs to show its structure:
// - RU/PL product names ("component + OEM"), short descriptions in both languages
// - PL translations for every product
// - analog relations (same component, shared equipment model) and accessories (consumables for the same models)
// - status "active" for every product, so the shop shows them
// - assembly group for every product (from the component name)
// - one demo article (ru, pl) linked to service consumables
// Run: npm run demo:enrich
import "dotenv/config";
import { sql } from "drizzle-orm";
import { db } from "../src/db";
import { slugify } from "../src/lib/catalog";

const PL_NODES: Record<string, string> = {
  "Баки и ресиверы": "Zbiorniki i odbiorniki cieczy",
  "Вентиляторы": "Wentylatory",
  "Виброгасители": "Tłumiki drgań",
  "Выхлоп": "Układ wydechowy",
  "Генератор": "Alternator",
  "Датчики и реле давления": "Czujniki i presostaty",
  "Капремонт: двигатель": "Remont silnika",
  "Капремонт: компрессор": "Remont sprężarki",
  "Клапаны": "Zawory",
  "Корпусные панели": "Panele obudowy",
  "Муфта": "Sprzęgło",
  "Насосы и термостат": "Pompy i termostat",
  "Натяжители и ролики": "Napinacze i rolki",
  "Радиаторы / конденсатор": "Chłodnice i skraplacz",
  "Ремни": "Paski",
  "Соленоиды и катушки": "Elektrozawory i cewki",
  "Стартер": "Rozrusznik",
  "Фильтры и осушители": "Filtry i osuszacze",
  "Электрика": "Elektryka",
  "Двигатель (навесное, уплотнения)": "Silnik (osprzęt, uszczelnienia)",
  "Компрессор (уплотнения, клапаны)": "Sprężarka (uszczelnienia, zawory)",
  "Прочее (фитинги, подшипники)": "Inne (złączki, łożyska)",
};

// Component (from the stock sheet) -> assembly group.
const NODE_ASSEMBLY: Record<string, string> = {
  "Баки и ресиверы": "refrigeration-circuit", "Вентиляторы": "condenser", "Виброгасители": "refrigeration-circuit",
  "Выхлоп": "fuel-exhaust", "Генератор": "electrical", "Датчики и реле давления": "refrigeration-circuit",
  "Капремонт: двигатель": "engine", "Капремонт: компрессор": "compressor", "Клапаны": "refrigeration-circuit",
  "Корпусные панели": "body", "Муфта": "drive", "Насосы и термостат": "engine", "Натяжители и ролики": "drive",
  "Радиаторы / конденсатор": "condenser", "Ремни": "drive", "Соленоиды и катушки": "electrical", "Стартер": "electrical",
  "Фильтры и осушители": "engine", "Электрика": "electrical", "Двигатель (навесное, уплотнения)": "engine",
  "Компрессор (уплотнения, клапаны)": "compressor", "Прочее (фитинги, подшипники)": "refrigeration-circuit",
};

interface Row { id: number; sku: string; node: string; oem: string | null; category: string; models: number[]; modelNames: string[] }

async function main() {
  const products = (await db.execute(sql`
    select p.id, p.sku, t.name as node, c.slug as category,
      (select string_agg(a.number, ', ' order by a.id) from product_aliases a where a.product_id = p.id and a.kind = 'oem') as oem,
      coalesce((select array_agg(pc.equipment_model_id order by pc.equipment_model_id) from product_compatibility pc where pc.product_id = p.id), '{}') as models,
      coalesce((select array_agg(m.make || ' ' || m.model_name order by m.make, m.model_name) from product_compatibility pc join equipment_models m on m.id = pc.equipment_model_id where pc.product_id = p.id), '{}') as "modelNames"
    from products p
    join product_translations t on t.product_id = p.id and t.locale = 'ru'
    left join categories c on c.id = p.category_id
    order by p.id`)).rows as unknown as Row[];

  // Names already enriched on an earlier run look like "Node — OEM"; recover the component name.
  for (const p of products) p.node = p.node.split(" — ")[0];

  await db.transaction(async (tx) => {
    for (const p of products) {
      const nodePl = PL_NODES[p.node] ?? p.node;
      const oem = p.oem ?? p.sku;
      const models = p.modelNames.join(", ");
      const texts = {
        ru: {
          name: `${p.node} — ${oem}`,
          short: `Аналог для ${models || "рефрижераторных установок"}. Номер для подбора: ${oem}.`,
          desc: `Демо-карточка. ${p.node}: аналог (не оригинал) для установок ${models || "Thermo King и Carrier Transicold"}. Номер производителя ${oem} указан для подбора. Характеристики и фото появятся после загрузки прайсов поставщиков.`,
        },
        pl: {
          name: `${nodePl} — ${oem}`,
          short: `Zamiennik do ${models || "agregatów chłodniczych"}. Numer do identyfikacji: ${oem}.`,
          desc: `Karta demonstracyjna. ${nodePl}: zamiennik (nie oryginał) do agregatów ${models || "Thermo King i Carrier Transicold"}. Numer producenta ${oem} podany w celu identyfikacji. Parametry i zdjęcia pojawią się po wczytaniu cenników dostawców.`,
        },
      };
      for (const [locale, t] of Object.entries(texts)) {
        const slug = `${slugify(t.name)}-${p.sku.toLowerCase()}`.slice(0, 200);
        await tx.execute(sql`
          insert into product_translations (product_id, locale, slug, name, short_description, description)
          values (${p.id}, ${locale}, ${slug}, ${t.name}, ${t.short}, ${t.desc})
          on conflict (product_id, locale) do update set slug = excluded.slug, name = excluded.name,
            short_description = excluded.short_description, description = excluded.description`);
      }
    }

    for (const p of products) {
      const slug = NODE_ASSEMBLY[p.node];
      if (slug) await tx.execute(sql`update products set assembly_id = (select id from assemblies where slug = ${slug}) where id = ${p.id}`);
    }

    await tx.execute(sql`delete from product_relations`);
    const shares = (a: Row, b: Row) => a.models.some((m) => b.models.includes(m));
    const consumables = products.filter((p) => p.category === "service-consumables");
    for (const p of products) {
      // Analogs: same component, at least one shared model. Stored one way; the shop shows them both ways.
      const analogs = products.filter((o) => o.id > p.id && o.node === p.node && shares(o, p)).slice(0, 3);
      for (const [i, o] of analogs.entries()) {
        await tx.execute(sql`insert into product_relations (from_product_id, to_product_id, kind, sort_order) values (${p.id}, ${o.id}, 'analog', ${i}) on conflict do nothing`);
      }
      // Accessories: service consumables for the same equipment.
      if (p.category !== "service-consumables") {
        const acc = consumables.filter((o) => shares(o, p)).slice(0, 4);
        for (const [i, o] of acc.entries()) {
          await tx.execute(sql`insert into product_relations (from_product_id, to_product_id, kind, sort_order) values (${p.id}, ${o.id}, 'accessory', ${i}) on conflict do nothing`);
        }
      }
    }
    await tx.execute(sql`update products set status = 'active', updated_at = now()`);

    // Demo article: replaced on every run (found by its Polish slug).
    await tx.execute(sql`delete from articles where id in (select article_id from article_translations where slug = 'demo-przeglad-agregatu-checklista')`);
    const [{ id: articleId }] = (await tx.execute(sql`insert into articles (status, published_at) values ('active', now()) returning id`)).rows as { id: number }[];
    const bodyPl = [
      "## Kiedy robić przegląd", "Przegląd agregatu warto zrobić co 1500–2000 motogodzin lub przed sezonem letnim. **To demonstracyjny tekst** pokazujący, jak artykuł łączy się z katalogiem.",
      "", "## Co wymienić", "- filtry paliwa, oleju i powietrza", "- paski napędowe", "- osuszacz w układzie chłodniczym",
      "", "Części do przeglądu znajdziesz w kategorii [Materiały eksploatacyjne](/pl/c/service-consumables) albo poniżej.",
    ].join("\n");
    const bodyRu = [
      "## Когда делать ТО", "ТО агрегата стоит делать каждые 1500–2000 моточасов или перед летним сезоном. **Это демо-текст**, он показывает, как статья связана с каталогом.",
      "", "## Что менять", "- топливный, масляный и воздушный фильтры", "- приводные ремни", "- осушитель в холодильном контуре",
      "", "Запчасти для ТО есть в категории [Расходники для ТО](/ru/c/service-consumables) и ниже.",
    ].join("\n");
    await tx.execute(sql`insert into article_translations (article_id, locale, slug, title, excerpt, body_md) values
      (${articleId}, 'pl', 'demo-przeglad-agregatu-checklista', 'Przegląd agregatu chłodniczego: lista części', 'Co wymienić podczas przeglądu agregatu Thermo King lub Carrier. Artykuł demonstracyjny.', ${bodyPl}),
      (${articleId}, 'ru', 'demo-to-agregata-spisok', 'ТО рефрижераторного агрегата: список запчастей', 'Что менять при ТО агрегата Thermo King или Carrier. Демо-статья.', ${bodyRu})`);
    for (const [i, p] of consumables.slice(0, 8).entries()) {
      await tx.execute(sql`insert into article_products (article_id, product_id, sort_order) values (${articleId}, ${p.id}, ${i})`);
    }
  });

  const n = async (q: string) => (await db.execute(sql.raw(q))).rows[0].n;
  console.log(
    "products:", await n("select count(*)::int n from products where status = 'active'"),
    "pl translations:", await n("select count(*)::int n from product_translations where locale = 'pl'"),
    "analog relations:", await n("select count(*)::int n from product_relations where kind = 'analog'"),
    "accessory relations:", await n("select count(*)::int n from product_relations where kind = 'accessory'"),
  );
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => process.exit(0));
