// Web analytics: Plausible (no cookies, no personal data -> no consent banner needed). Off unless NEXT_PUBLIC_PLAUSIBLE_SRC is set.
// NEXT_PUBLIC_PLAUSIBLE_SRC: the script URL from the Plausible site settings (or a self-hosted instance).
// NEXT_PUBLIC_PLAUSIBLE_DOMAIN: only for the older script.js, which needs data-domain.
export const PLAUSIBLE_SRC = process.env.NEXT_PUBLIC_PLAUSIBLE_SRC ?? "";
export const PLAUSIBLE_DOMAIN = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? "";

/** Origin to allow in the Content Security Policy, or "" when analytics is off or the URL is invalid. */
export function analyticsOrigin(src = PLAUSIBLE_SRC): string {
  try { return src ? new URL(src).origin : ""; } catch { return ""; }
}

type Plausible = (event: string, options?: { props?: Record<string, string | number> }) => void;

/** Custom event (goal), e.g. track("Order"). Does nothing when analytics is off. */
export function track(event: string, props?: Record<string, string | number>) {
  if (typeof window === "undefined") return;
  const p = (window as unknown as { plausible?: Plausible }).plausible;
  p?.(event, props ? { props } : undefined);
}
