// Copies the buyer guides from src/content/guides.ts into the articles table (published). Safe to run again:
// a guide found by its Polish slug gets its texts updated; edits made in the admin to these texts are overwritten.
import "dotenv/config";
import { sql } from "drizzle-orm";
import { db } from "../src/db";
import { GUIDES } from "../src/content/guides";

async function main() {
  for (const g of GUIDES) {
    await db.transaction(async (tx) => {
      const found = (await tx.execute(sql`select article_id as id from article_translations where locale = 'pl' and slug = ${g.key}`)).rows as { id: number }[];
      const id = found[0]?.id ?? ((await tx.execute(sql`insert into articles (status, published_at) values ('active', now()) returning id`)).rows as { id: number }[])[0].id;
      for (const locale of ["pl", "ru"] as const) {
        const t = g[locale];
        await tx.execute(sql`
          insert into article_translations (article_id, locale, slug, title, excerpt, body_md, seo_description)
          values (${id}, ${locale}, ${t.slug}, ${t.title}, ${t.excerpt}, ${t.body}, ${t.seoDescription})
          on conflict (article_id, locale) do update set slug = excluded.slug, title = excluded.title, excerpt = excluded.excerpt,
            body_md = excluded.body_md, seo_description = excluded.seo_description`);
      }
      if (g.nodes?.length) {
        await tx.execute(sql`delete from article_products where article_id = ${id}`);
        await tx.execute(sql`
          insert into article_products (article_id, product_id, sort_order)
          select ${id}, p.id, row_number() over (order by p.stock_qty desc, p.id) - 1
          from products p join assemblies a on a.id = p.assembly_id
          where a.slug in (${sql.join(g.nodes.map((n) => sql`${n}`), sql`, `)}) and p.status = 'active'
          order by p.stock_qty desc, p.id limit 8`);
      }
      console.log(`${found.length ? "updated" : "added"}: ${g.key}`);
    });
  }
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
