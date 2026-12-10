// Pricing rule: our net price is 3% below the competitor's net price,
// but never below our landed cost (owner's decision, 2026-12-10). When -3% would go below cost,
// the -3% rule does not apply and the net price is the landed cost plus MIN_MARKUP_PERCENT.
// All arithmetic is done in integer grosz (1/100 PLN) to avoid floating-point errors.

export const PRICE_DISCOUNT_PERCENT = 3;
export const DEFAULT_VAT_PERCENT = 23;
/** Markup over landed cost used when the -3% rule would sell below cost. Owner to confirm. */
export const MIN_MARKUP_PERCENT = 0;

/** Parse a PLN amount string such as "299.00" or "299,00" into grosz. */
export function plnToGrosz(value: string | number): number {
  const s = String(value).trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) {
    throw new Error(`Invalid PLN amount: "${value}"`);
  }
  const [whole, frac = ""] = s.split(".");
  return Number(whole) * 100 + Number((frac + "00").slice(0, 2));
}

/** Format grosz as a PLN string with two decimals, e.g. 29003 -> "290.03". */
export function groszToPln(grosz: number): string {
  const sign = grosz < 0 ? "-" : "";
  const abs = Math.abs(grosz);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** Round a non-negative value to the nearest integer (half up), for integer arithmetic. */
function roundDiv(numerator: number, denominator: number): number {
  return Math.floor((numerator * 2 + denominator) / (denominator * 2));
}

/** Our net price (grosz) from the competitor's net price (grosz). */
export function ourNetGrosz(competitorNetGrosz: number, discountPercent = PRICE_DISCOUNT_PERCENT): number {
  return roundDiv(competitorNetGrosz * (100 - discountPercent), 100);
}

/** Gross price (grosz) from net price (grosz) and VAT percent. */
export function grossFromNetGrosz(netGrosz: number, vatPercent = DEFAULT_VAT_PERCENT): number {
  return roundDiv(netGrosz * (100 + vatPercent), 100);
}

/** Lowest allowed net price (grosz) for a landed cost (grosz): cost plus the minimum markup, rounded up. */
export function costFloorGrosz(landedCostGrosz: number, markupPercent = MIN_MARKUP_PERCENT): number {
  return Math.ceil((landedCostGrosz * (100 + markupPercent)) / 100);
}

/** "competitor-3%": the normal rule. "cost-floor": -3% would be below cost, so the price is the cost floor. */
export type PriceRule = "competitor-3%" | "cost-floor";

export interface PriceQuote {
  competitorNetPln: string;
  ourNetPln: string;
  ourGrossPln: string;
  rule: PriceRule;
}

/**
 * Full calculation from the competitor's net price string.
 * landedCostPln: our landed cost per unit, net. When given, the net price never goes below it.
 */
export function quotePrice(
  competitorNetPln: string | number,
  vatPercent = DEFAULT_VAT_PERCENT,
  landedCostPln?: string | number | null,
): PriceQuote {
  const competitorNet = plnToGrosz(competitorNetPln);
  let ourNet = ourNetGrosz(competitorNet);
  let rule: PriceRule = "competitor-3%";
  if (landedCostPln !== undefined && landedCostPln !== null && landedCostPln !== "") {
    const floor = costFloorGrosz(plnToGrosz(landedCostPln));
    if (ourNet < floor) {
      ourNet = floor;
      rule = "cost-floor";
    }
  }
  const ourGross = grossFromNetGrosz(ourNet, vatPercent);
  return {
    competitorNetPln: groszToPln(competitorNet),
    ourNetPln: groszToPln(ourNet),
    ourGrossPln: groszToPln(ourGross),
    rule,
  };
}
