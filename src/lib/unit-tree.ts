// Default catalog tree: make -> unit type -> series -> model, plus the assembly nodes of a unit.
// Synced into the database by syncUnitTree (src/lib/unit-tree-sync.ts): missing entries are created,
// entries edited in the admin stay as they are. Model names are as the makers write them.

export interface TreeType { slug: string; ru: string; pl: string }
export interface TreeSeries { slug: string; name: string; type: string; models: string[] }
export interface TreeMake { slug: string; name: string; series: TreeSeries[] }
export interface TreeNode { slug: string; ru: string; pl: string; parent?: string }

export const UNIT_TYPES: TreeType[] = [
  { slug: "trailer", ru: "Прицепы и полуприцепы", pl: "Naczepy i przyczepy" },
  { slug: "truck", ru: "Грузовики и фургоны", pl: "Samochody ciężarowe i dostawcze" },
  { slug: "container", ru: "Контейнеры", pl: "Kontenery" },
  { slug: "apu-bus", ru: "APU и автобусы", pl: "APU i autobusy" },
];

export const UNIT_MAKES: TreeMake[] = [
  {
    slug: "thermo-king",
    name: "Thermo King",
    series: [
      { slug: "slxi", name: "SLXi", type: "trailer", models: ["SLXi-100", "SLXi-200", "SLXi-300", "SLXi-400", "SLXi Spectrum"] },
      { slug: "slxe", name: "SLXe", type: "trailer", models: ["SLXe-100", "SLXe-200", "SLXe-300", "SLXe-400", "SLXe Spectrum"] },
      { slug: "sl", name: "SL", type: "trailer", models: ["SL-100", "SL-200", "SL-300", "SL-400"] },
      { slug: "advancer", name: "Advancer", type: "trailer", models: ["Advancer A-360", "Advancer A-400", "Advancer A-500"] },
      { slug: "t-series", name: "T-Series", type: "truck", models: ["T-600R", "T-800R", "T-1000R", "T-1200R", "T-1000 Spectrum", "T-1200 Spectrum"] },
      { slug: "ut", name: "UT", type: "truck", models: ["UT-800", "UT-1200", "UT Spectrum"] },
      { slug: "v-series", name: "V-Series", type: "truck", models: ["V-200", "V-300", "V-500", "V-800"] },
      { slug: "magnum", name: "Magnum", type: "container", models: ["Magnum Plus", "Magnum 20"] },
      { slug: "tripac", name: "TriPac", type: "apu-bus", models: ["TriPac", "TriPac Evolution", "TriPac Envidia"] },
      { slug: "athenia", name: "Athenia", type: "apu-bus", models: ["Athenia MkIII"] },
    ],
  },
  {
    slug: "carrier-transicold",
    name: "Carrier Transicold",
    series: [
      { slug: "vector", name: "Vector", type: "trailer", models: ["Vector 1350", "Vector 1550", "Vector 1850", "Vector 1950", "Vector HE 17", "Vector HE 19"] },
      { slug: "maxima", name: "Maxima", type: "trailer", models: ["Maxima 1000", "Maxima 1200", "Maxima 1300"] },
      { slug: "supra", name: "Supra", type: "truck", models: ["Supra 550", "Supra 750", "Supra 850", "Supra 950", "Supra 1150", "Supra 1250"] },
      { slug: "xarios", name: "Xarios", type: "truck", models: ["Xarios 350", "Xarios 500", "Xarios 600"] },
      { slug: "primeline", name: "PrimeLINE", type: "container", models: ["PrimeLINE"] },
      { slug: "thinline", name: "ThinLINE", type: "container", models: ["ThinLINE"] },
      { slug: "naturaline", name: "NaturaLINE", type: "container", models: ["NaturaLINE"] },
      { slug: "comfortpro", name: "ComfortPro", type: "apu-bus", models: ["ComfortPro APU"] },
    ],
  },
];

/** Assembly nodes: the last level of the tree. Children belong to a parent node. */
export const UNIT_NODES: TreeNode[] = [
  { slug: "compressor", ru: "Компрессор", pl: "Sprężarka" },
  { slug: "engine", ru: "Двигатель", pl: "Silnik" },
  { slug: "engine-filters", ru: "Фильтры", pl: "Filtry", parent: "engine" },
  { slug: "engine-belts", ru: "Ремни, ролики и муфта", pl: "Paski, rolki i sprzęgło", parent: "engine" },
  { slug: "engine-gaskets", ru: "Прокладки и уплотнения", pl: "Uszczelki i uszczelnienia", parent: "engine" },
  { slug: "engine-fuel-exhaust", ru: "Топливо и выхлоп", pl: "Paliwo i wydech", parent: "engine" },
  { slug: "electrical", ru: "Электрика и датчики", pl: "Elektryka i czujniki" },
  { slug: "fans-motors", ru: "Вентиляторы и моторы", pl: "Wentylatory i silniki elektryczne" },
  { slug: "refrigeration-circuit", ru: "Холодильный контур", pl: "Obieg chłodniczy" },
  { slug: "condenser", ru: "Конденсатор и радиатор", pl: "Skraplacz i chłodnica", parent: "refrigeration-circuit" },
  { slug: "evaporator", ru: "Испаритель", pl: "Parownik", parent: "refrigeration-circuit" },
  { slug: "controllers", ru: "Контроллеры и дисплеи", pl: "Sterowniki i wyświetlacze" },
  { slug: "repair-kits", ru: "Ремкомплекты", pl: "Zestawy naprawcze" },
  { slug: "body", ru: "Корпус и панели", pl: "Obudowa i panele" },
];

/** Old node slugs (before the brand tree) and the node that replaces them. */
export const LEGACY_NODE_SLUGS: Record<string, string> = { drive: "engine-belts", "fuel-exhaust": "engine-fuel-exhaust" };

/** URL slug of a model within its series: "SLXi-300" -> "slxi-300", "Vector HE 19" -> "vector-he-19". */
export function modelSlug(name: string): string {
  return name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "model";
}

/** "Make|Model" keys of every model in the default tree (the catalog CSV names models this way). */
export function treeModelKeys(): Set<string> {
  return new Set(UNIT_MAKES.flatMap((m) => m.series.flatMap((s) => s.models.map((x) => `${m.name}|${x}`))));
}
