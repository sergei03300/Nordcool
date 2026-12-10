import { NextResponse, type NextRequest } from "next/server";
import { checkAdminAuth } from "./lib/admin-auth";
import { localeFromAcceptLanguage } from "./i18n/config";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // "/" -> the shop in the visitor's language (pl by default).
  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = `/${localeFromAcceptLanguage(request.headers.get("accept-language"))}`;
    return NextResponse.redirect(url);
  }

  // Admin area: HTTP Basic auth (ADMIN_USER / ADMIN_PASSWORD).
  const result = checkAdminAuth(request.headers.get("authorization"));
  if (result === "ok") return NextResponse.next();
  if (result === "not_configured") {
    return new NextResponse("Admin is disabled: ADMIN_PASSWORD is not set.", { status: 503 });
  }
  return new NextResponse("Authentication required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Nordcool admin", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/", "/admin", "/admin/:path*"],
};
