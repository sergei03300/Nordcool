// Pricing rule: our net price is 3% below the competitor's net price.
// All arithmetic is done in integer grosz (1/100 PLN) to avoid floating-point errors.

export const PRICE_DISCOUNT_PERCENT = 3;
export const DEFAULT_VAT_PERCENT = 23;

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

export interface PriceQuote {
  competitorNetPln: string;
  ourNetPln: string;
  ourGrossPln: string;
}

/** Full calculation from the competitor's net price string. */
export function quotePrice(competitorNetPln: string | number, vatPercent = DEFAULT_VAT_PERCENT): PriceQuote {
  const competitorNet = plnToGrosz(competitorNetPln);
  const ourNet = ourNetGrosz(competitorNet);
  const ourGross = grossFromNetGrosz(ourNet, vatPercent);
  return {
    competitorNetPln: groszToPln(competitorNet),
    ourNetPln: groszToPln(ourNet),
    ourGrossPln: groszToPln(ourGross),
  };
}
