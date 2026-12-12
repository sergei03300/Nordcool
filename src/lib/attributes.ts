// Product characteristics: value normalisation and the CSV "specs" column format.
// Pure functions shared by the admin, the import/export and tests.

export type AttributeKind = "number" | "text";

export interface NormalizedValue { value: string; valueNum: string | null }

/** Normalises one value. Numbers accept a comma as decimal separator. Returns an error text on failure. */
export function normalizeAttrValue(kind: AttributeKind, raw: string): NormalizedValue | { error: string } {
  const v = raw.trim().replace(/\s+/g, " ");
  if (!v) return { error: "пустое значение" };
  if (v.length > 200) return { error: "длиннее 200 символов" };
  if (kind === "number") {
    const n = v.replace(/\s/g, "").replace(",", ".");
    if (!/^-?\d+(\.\d+)?$/.test(n)) return { error: `не число: ${v}` };
    const num = Number(n);
    if (Math.abs(num) >= 1e10) return { error: `слишком большое число: ${v}` };
    // Canonical text form: no trailing zeros, dot as separator ("12.50" -> "12.5").
    const value = String(num);
    return { value, valueNum: value };
  }
  return { value: v, valueNum: null };
}

export const ATTRIBUTE_CODE_RE = /^[a-z][a-z0-9_]{0,59}$/;

/** "voltage=12;refrigerant=R404A" -> [["voltage","12"],["refrigerant","R404A"]]. */
export function parseSpecs(raw: string): { pairs: [string, string][]; errors: string[] } {
  const pairs: [string, string][] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(";").map((x) => x.trim()).filter(Boolean)) {
    const eq = part.indexOf("=");
    const code = (eq < 0 ? part : part.slice(0, eq)).trim().toLowerCase();
    const value = eq < 0 ? "" : part.slice(eq + 1).trim();
    if (!ATTRIBUTE_CODE_RE.test(code)) { errors.push(`код характеристики "${code}"`); continue; }
    if (!value) { errors.push(`${code}: пустое значение`); continue; }
    if (seen.has(code)) { errors.push(`${code}: указан дважды`); continue; }
    seen.add(code);
    pairs.push([code, value]);
  }
  return { pairs, errors };
}

export function formatSpecs(pairs: [string, string][]): string {
  return pairs.map(([c, v]) => `${c}=${v.replace(/;/g, ",")}`).join(";");
}

/** Text shown to customers: "12 V", "R404A". */
export function displayValue(value: string, unit: string | null, locale: string): string {
  const v = /^-?\d+(\.\d+)?$/.test(value) ? Number(value).toLocaleString(locale === "ru" ? "ru-RU" : "pl-PL", { maximumFractionDigits: 4 }) : value;
  return unit ? `${v} ${unit}` : v;
}

/** Sort filter values: numbers numerically, text alphabetically. */
export function sortValues(kind: AttributeKind, values: string[]): string[] {
  return [...values].sort(kind === "number" ? (a, b) => Number(a) - Number(b) : (a, b) => a.localeCompare(b, "pl"));
}

/** Reads ?spec_<code>=v&spec_<code>=v2 from search params into { code: [values] }. */
export function specFiltersFromParams(sp: Record<string, string | string[] | undefined>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [k, raw] of Object.entries(sp)) {
    if (!k.startsWith("spec_")) continue;
    const code = k.slice(5);
    if (!ATTRIBUTE_CODE_RE.test(code)) continue;
    const vals = (Array.isArray(raw) ? raw : [raw]).filter((x): x is string => !!x && x.length <= 200).slice(0, 20);
    if (vals.length) out[code] = [...new Set(vals)];
  }
  return out;
}

/** Adds or removes one value of a characteristic filter. */
export function toggleSpec(specs: Record<string, string[]>, code: string, value: string): Record<string, string[]> {
  const cur = specs[code] ?? [];
  const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
  const out = { ...specs };
  if (next.length) out[code] = next;
  else delete out[code];
  return out;
}

export function appendSpecParams(q: URLSearchParams, specs: Record<string, string[]>): URLSearchParams {
  for (const [code, vals] of Object.entries(specs)) for (const v of vals) q.append(`spec_${code}`, v);
  return q;
}
