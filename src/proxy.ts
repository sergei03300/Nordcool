import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, adminConfigured, verifySession } from "./lib/admin-auth";
import { localeFromAcceptLanguage } from "./i18n/config";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // "/" -> the shop in the visitor's language (pl by default).
  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = `/${localeFromAcceptLanguage(request.headers.get("accept-language"))}`;
    return NextResponse.redirect(url);
  }

  // Admin area: signed session cookie from /admin-login (password + optional authenticator code).
  if (!adminConfigured()) return new NextResponse("Admin is disabled: ADMIN_PASSWORD is not set.", { status: 503 });
  if (verifySession(request.cookies.get(ADMIN_COOKIE)?.value)) {
    const res = NextResponse.next();
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
  // Files and API-like routes get a plain 401; pages go to the sign-in form.
  if (/\/(export|slip)(\/|$)/.test(pathname) && request.method === "GET" && !request.headers.get("accept")?.includes("text/html")) {
    return new NextResponse("Authentication required.", { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/admin-login";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/", "/admin", "/admin/:path*"],
};
