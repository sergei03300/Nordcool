"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_COOKIE, ADMIN_SESSION_HOURS, checkCredentials, clearLoginFailures, loginBlocked, recordLoginFailure, signSession,
} from "@/lib/admin-auth";
import { SITE_URL } from "@/lib/site";

export type LoginState = { error?: "bad" | "blocked" | "not_configured" };

// Behind one reverse proxy (Caddy/nginx, see docs/DEPLOY.md) the LAST X-Forwarded-For entry is the address the proxy saw;
// earlier entries come from the client and can be faked.
async function clientIp() {
  const h = await headers();
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  return (chain.at(-1) ?? h.get("x-real-ip") ?? "local").slice(0, 64);
}

const safeNext = (v: string) => (/^\/admin(\/[\w\-./?=&%]*)?$/.test(v) && !v.includes("//") ? v : "/admin/overview");

export async function adminLogin(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const ip = await clientIp();
  if (loginBlocked(ip)) return { error: "blocked" };
  const result = checkCredentials(String(fd.get("user") ?? ""), String(fd.get("password") ?? ""), String(fd.get("code") ?? ""));
  if (result === "not_configured") return { error: "not_configured" };
  if (result !== "ok") {
    recordLoginFailure(ip);
    await new Promise((r) => setTimeout(r, 400)); // slows down guessing
    return { error: loginBlocked(ip) ? "blocked" : "bad" };
  }
  clearLoginFailures(ip);
  (await cookies()).set(ADMIN_COOKIE, signSession(), {
    httpOnly: true, sameSite: "strict", path: "/", maxAge: ADMIN_SESSION_HOURS * 3600, secure: SITE_URL.startsWith("https://"),
  });
  redirect(safeNext(String(fd.get("next") ?? "")));
}

export async function adminLogout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin-login");
}
