// Catalog tree for the storefront: make -> unit type -> series -> model -> assembly node.
// Counts are of active products. One product fits many models (product_compatibility), so it appears
// under every model it fits without being duplicated.
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import type { ShopLocale } from "@/i18n/config";

async function rows<T>(query: SQL): Promise<T[]> {
  return (await db.execute(query)).rows as T[];
}

export interface Make { id: number; slug: string; name: string }
export interface UnitType { id: number; slug: string; name: string }
export interface Series { id: number; slug: string; name: string; make: Make; type: UnitType }
export interface Model { id: number; slug: string; name: string; series: Series }
export interface TreeNode { id: number; slug: string; name: string; parentId: number | null; count: number; children: TreeNode[] }

/** Where in the tree a product list is: the deeper, the narrower. */
export interface TreeScope { makeId?: number; typeId?: number; seriesId?: number; modelId?: number }

const typeName = (locale: ShopLocale, alias: string) => {
  const t = sql.raw(alias);
  return sql`coalesce((select name from unit_type_translations where type_id = ${t}.id and locale = ${locale}),
    (select name from unit_type_translations where type_id = ${t}.id and locale = 'ru'), ${t}.slug)`;
};

/** SQL condition "product p fits the scope". */
export function scopeCondition(scope: TreeScope): SQL | null {
  if (scope.modelId) return sql`exists (select 1 from product_compatibility pc where pc.product_id = p.id and pc.equipment_model_id = ${scope.modelId})`;
  const conds: SQL[] = [];
  if (scope.seriesId) conds.push(sql`m.series_id = ${scope.seriesId}`);
  if (scope.makeId) conds.push(sql`s.make_id = ${scope.makeId}`);
  if (scope.typeId) conds.push(sql`s.type_id = ${scope.typeId}`);
  if (!conds.length) return null;
  return sql`exists (select 1 from product_compatibility pc join equipment_models m on m.id = pc.equipment_model_id
    join unit_series s on s.id = m.series_id where pc.product_id = p.id and s.is_active and ${sql.join(conds, sql` and `)})`;
}

export async function listMakes() {
  return rows<Make & { count: number }>(sql`
    select mk.id, mk.slug, mk.name,
      (select count(distinct p.id)::int from products p join product_compatibility pc on pc.product_id = p.id
        join equipment_models m on m.id = pc.equipment_model_id join unit_series s on s.id = m.series_id
        where p.status = 'active' and s.make_id = mk.id and s.is_active) as count
    from unit_makes mk where mk.is_active order by mk.sort_order, mk.id`);
}

export async function getMake(slug: string): Promise<Make | null> {
  const [m] = await rows<Make>(sql`select id, slug, name from unit_makes where slug = ${slug} and is_active`);
  return m ?? null;
}

export async function getType(locale: ShopLocale, slug: string): Promise<UnitType | null> {
  const [t] = await rows<UnitType>(sql`select ut.id, ut.slug, ${typeName(locale, "ut")} as name from unit_types ut where ut.slug = ${slug}`);
  return t ?? null;
}

export interface SeriesSummary {
  id: number; slug: string; name: string; typeId: number; typeSlug: string; typeName: string; count: number;
  models: { id: number; slug: string; name: string; count: number }[];
}

/** Series of a make (optionally of one unit type) with their models, grouped in the order of the types. */
export async function listSeries(locale: ShopLocale, makeId: number, typeId?: number): Promise<SeriesSummary[]> {
  const series = await rows<Omit<SeriesSummary, "models">>(sql`
    select s.id, s.slug, s.name, ut.id as "typeId", ut.slug as "typeSlug", ${typeName(locale, "ut")} as "typeName",
      (select count(distinct p.id)::int from products p join product_compatibility pc on pc.product_id = p.id
        join equipment_models m on m.id = pc.equipment_model_id where p.status = 'active' and m.series_id = s.id) as count
    from unit_series s join unit_types ut on ut.id = s.type_id
    where s.make_id = ${makeId} and s.is_active ${typeId ? sql`and s.type_id = ${typeId}` : sql``}
    order by ut.sort_order, ut.id, s.sort_order, s.id`);
  if (!series.length) return [];
  const models = await rows<{ id: number; slug: string; name: string; count: number; seriesId: number }>(sql`
    select m.id, m.slug, m.model_name as name, m.series_id as "seriesId",
      (select count(*)::int from product_compatibility pc join products p on p.id = pc.product_id
        where pc.equipment_model_id = m.id and p.status = 'active') as count
    from equipment_models m
    where m.series_id = any(${`{${series.map((s) => s.id).join(",")}}`}::int[]) and m.slug is not null
    order by m.sort_order, m.model_name`);
  return series.map((s) => ({
    ...s, models: models.filter((m) => m.seriesId === s.id).map((m) => ({ id: m.id, slug: m.slug, name: m.name, count: m.count })),
  }));
}

export async function getSeries(locale: ShopLocale, makeSlug: string, seriesSlug: string): Promise<Series | null> {
  const [r] = await rows<{ id: number; slug: string; name: string; makeId: number; makeSlug: string; makeName: string; typeId: number; typeSlug: string; typeName: string }>(sql`
    select s.id, s.slug, s.name, mk.id as "makeId", mk.slug as "makeSlug", mk.name as "makeName",
      ut.id as "typeId", ut.slug as "typeSlug", ${typeName(locale, "ut")} as "typeName"
    from unit_series s join unit_makes mk on mk.id = s.make_id join unit_types ut on ut.id = s.type_id
    where mk.slug = ${makeSlug} and s.slug = ${seriesSlug} and s.is_active and mk.is_active`);
  if (!r) return null;
  return { id: r.id, slug: r.slug, name: r.name, make: { id: r.makeId, slug: r.makeSlug, name: r.makeName }, type: { id: r.typeId, slug: r.typeSlug, name: r.typeName } };
}

export async function getModelInSeries(series: Series, modelSlug: string): Promise<Model | null> {
  const [m] = await rows<{ id: number; slug: string; name: string }>(sql`
    select id, slug, model_name as name from equipment_models where series_id = ${series.id} and slug = ${modelSlug}`);
  return m ? { ...m, series } : null;
}

/** Tree address of models by id (for links from product pages and old /models/<id> addresses). */
export async function modelPaths(ids: number[]) {
  const clean = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  if (!clean.length) return [];
  return rows<{ id: number; name: string; make: string; makeSlug: string; typeSlug: string; seriesSlug: string; seriesName: string; slug: string }>(sql`
    select m.id, m.model_name as name, mk.name as make, mk.slug as "makeSlug", ut.slug as "typeSlug", s.slug as "seriesSlug", s.name as "seriesName", m.slug
    from equipment_models m join unit_series s on s.id = m.series_id join unit_makes mk on mk.id = s.make_id join unit_types ut on ut.id = s.type_id
    where m.id = any(${`{${clean.join(",")}}`}::int[]) and m.slug is not null and s.is_active and mk.is_active
    order by mk.sort_order, ut.sort_order, s.sort_order, m.sort_order, m.model_name`);
}

/** Assembly nodes as a two-level tree with the number of active products in the scope (a parent counts its children). */
export async function listNodes(locale: ShopLocale, scope: TreeScope): Promise<TreeNode[]> {
  const cond = scopeCondition(scope);
  const [nodes, counts] = await Promise.all([
    rows<{ id: number; slug: string; name: string; parentId: number | null }>(sql`
      select a.id, a.slug, coalesce(tl.name, tr.name, a.slug) as name, a.parent_id as "parentId"
      from assemblies a
      left join assembly_translations tl on tl.assembly_id = a.id and tl.locale = ${locale}
      left join assembly_translations tr on tr.assembly_id = a.id and tr.locale = 'ru'
      order by a.sort_order, a.id`),
    rows<{ id: number; count: number }>(sql`
      select p.assembly_id as id, count(*)::int as count from products p
      where p.status = 'active' and p.assembly_id is not null ${cond ? sql`and ${cond}` : sql``} group by p.assembly_id`),
  ]);
  const own = new Map(counts.map((c) => [c.id, c.count]));
  const byId = new Map(nodes.map((n) => [n.id, { ...n, count: own.get(n.id) ?? 0, children: [] as TreeNode[] }]));
  const top: TreeNode[] = [];
  for (const n of byId.values()) {
    const parent = n.parentId ? byId.get(n.parentId) : undefined;
    if (parent) parent.children.push(n);
    else top.push(n);
  }
  for (const n of top) n.count += n.children.reduce((sum, c) => sum + c.count, 0);
  return top;
}

/** Find a node (top or child) by slug in a tree from listNodes, with its parent. */
export function findNode(tree: TreeNode[], slug: string): { node: TreeNode; parent: TreeNode | null } | null {
  for (const n of tree) {
    if (n.slug === slug) return { node: n, parent: null };
    const c = n.children.find((x) => x.slug === slug);
    if (c) return { node: c, parent: n };
  }
  return null;
}

/** Number of active products in a scope. */
export async function countInScope(scope: TreeScope): Promise<number> {
  const cond = scopeCondition(scope);
  const [r] = await rows<{ n: number }>(sql`select count(*)::int as n from products p where p.status = 'active' ${cond ? sql`and ${cond}` : sql``}`);
  return r?.n ?? 0;
}
