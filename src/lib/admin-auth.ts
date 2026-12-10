// HTTP Basic auth check for the admin area. No Next.js imports, so the proxy and server actions share it.
// Credentials come from ADMIN_USER (default "admin") and ADMIN_PASSWORD. Without ADMIN_PASSWORD the admin is closed.

function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ (b.charCodeAt(i % (b.length || 1)) || 0);
  }
  return diff === 0;
}

export type AdminAuthResult = "ok" | "unauthorized" | "not_configured";

export function checkAdminAuth(
  authorization: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): AdminAuthResult {
  const password = env.ADMIN_PASSWORD;
  if (!password) return "not_configured";
  const user = env.ADMIN_USER || "admin";
  if (!authorization?.startsWith("Basic ")) return "unauthorized";
  let decoded: string;
  try {
    decoded = atob(authorization.slice(6).trim());
  } catch {
    return "unauthorized";
  }
  const sep = decoded.indexOf(":");
  if (sep < 0) return "unauthorized";
  const okUser = safeEqual(decoded.slice(0, sep), user);
  const okPass = safeEqual(decoded.slice(sep + 1), password);
  return okUser && okPass ? "ok" : "unauthorized";
}
