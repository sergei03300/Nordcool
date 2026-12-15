// Writes the default catalog tree (src/lib/unit-tree.ts) into the database. Idempotent and safe for a live shop:
// creates what is missing and links existing models to their series; names and order edited in the admin stay.
import { sql } from "drizzle-orm";
import type { db as Db } from "@/db";
import { LEGACY_NODE_SLUGS, UNIT_MAKES, UNIT_NODES, UNIT_TYPES, modelSlug } from "./unit-tree";

type Exec = Pick<typeof Db, "execute">;

export async function syncUnitTree(tx: Exec) {
  const one = async <T>(q: ReturnType<typeof sql>) => (await tx.execute(q)).rows[0] as T | undefined;

  for (const [i, t] of UNIT_TYPES.entries()) {
    await tx.execute(sql`insert into unit_types (slug, sort_order) values (${t.slug}, ${i * 10}) on conflict (slug) do nothing`);
    for (const [locale, name] of [["ru", t.ru], ["pl", t.pl]]) {
      await tx.execute(sql`insert into unit_type_translations (type_id, locale, name)
        select id, ${locale}, ${name} from unit_types where slug = ${t.slug} on conflict do nothing`);
    }
  }

  for (const [mi, m] of UNIT_MAKES.entries()) {
    await tx.execute(sql`insert into unit_makes (slug, name, sort_order) values (${m.slug}, ${m.name}, ${mi * 10}) on conflict do nothing`);
    const make = await one<{ id: number; name: string }>(sql`select id, name from unit_makes where slug = ${m.slug}`);
    if (!make) continue;
    for (const [si, s] of m.series.entries()) {
      await tx.execute(sql`insert into unit_series (make_id, type_id, slug, name, sort_order)
        select ${make.id}, id, ${s.slug}, ${s.name}, ${si * 10} from unit_types where slug = ${s.type}
        on conflict (make_id, slug) do nothing`);
      const series = await one<{ id: number }>(sql`select id from unit_series where make_id = ${make.id} and slug = ${s.slug}`);
      if (!series) continue;
      for (const [xi, name] of s.models.entries()) {
        // A model of the same make and name (e.g. created by an import) is linked to the series, not duplicated.
        await tx.execute(sql`insert into equipment_models (make, model_name, series_id, slug, sort_order)
          values (${make.name}, ${name}, ${series.id}, ${modelSlug(name)}, ${xi * 10})
          on conflict (make, model_name) do update set
            series_id = excluded.series_id, slug = coalesce(equipment_models.slug, excluded.slug)
          where equipment_models.series_id is null`);
      }
    }
  }

  // Nodes: renamed legacy slugs first (keeps product links), then missing nodes, then parents.
  let migrated = false;
  for (const [oldSlug, newSlug] of Object.entries(LEGACY_NODE_SLUGS)) {
    const node = UNIT_NODES.find((n) => n.slug === newSlug)!;
    const moved = await one<{ id: number }>(sql`update assemblies set slug = ${newSlug}
      where slug = ${oldSlug} and not exists (select 1 from assemblies where slug = ${newSlug}) returning id`);
    if (moved) {
      migrated = true;
      for (const [locale, name] of [["ru", node.ru], ["pl", node.pl]]) {
        await tx.execute(sql`insert into assembly_translations (assembly_id, locale, name) values (${moved.id}, ${locale}, ${name})
          on conflict (assembly_id, locale) do update set name = excluded.name`);
      }
    }
  }
  for (const [i, n] of UNIT_NODES.entries()) {
    const created = await one<{ id: number }>(sql`insert into assemblies (slug, sort_order) values (${n.slug}, ${i * 10})
      on conflict (slug) do nothing returning id`);
    if (created) {
      for (const [locale, name] of [["ru", n.ru], ["pl", n.pl]]) {
        await tx.execute(sql`insert into assembly_translations (assembly_id, locale, name) values (${created.id}, ${locale}, ${name}) on conflict do nothing`);
      }
    }
  }
  for (const n of UNIT_NODES.filter((x) => x.parent)) {
    await tx.execute(sql`update assemblies set parent_id = (select id from assemblies where slug = ${n.parent!})
      where slug = ${n.slug} and parent_id is null`);
  }
  if (migrated) {
    // First run after the old flat node list: put the default nodes in the order of the new tree.
    for (const [i, n] of UNIT_NODES.entries()) await tx.execute(sql`update assemblies set sort_order = ${i * 10} where slug = ${n.slug}`);
  }
  await renameLegacyNodeNames(tx);
}

/** One-time renames of default node names that changed with the brand tree (only while they still have the old text). */
async function renameLegacyNodeNames(tx: Exec) {
  const renames: [string, string, string, string][] = [
    ["electrical", "ru", "Электрика и управление", "Электрика и датчики"],
    ["electrical", "pl", "Elektryka i sterowanie", "Elektryka i czujniki"],
    ["body", "ru", "Корпус", "Корпус и панели"],
    ["body", "pl", "Obudowa", "Obudowa i panele"],
  ];
  for (const [slug, locale, from, to] of renames) {
    await tx.execute(sql`update assembly_translations set name = ${to}
      where locale = ${locale} and name = ${from} and assembly_id = (select id from assemblies where slug = ${slug})`);
  }
}
