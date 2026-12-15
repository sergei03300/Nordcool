// Old model address /<locale>/models/<id> (before the brand tree) -> the model page in the tree, 301.
// /<locale>/models and /<locale>/c/... redirect to /<locale>/catalog in next.config.ts.
import { NextResponse } from "next/server";
import { isShopLocale } from "@/i18n/config";
import { modelPaths } from "@/lib/shop/tree";

export async function GET(request: Request, ctx: RouteContext<"/[locale]/models/[id]">) {
  const { locale, id } = await ctx.params;
  if (!isShopLocale(locale)) return new NextResponse("Not found", { status: 404 });
  const [m] = await modelPaths([Number(id)]);
  const assembly = new URL(request.url).searchParams.get("assembly");
  const path = m ? `/${locale}/${m.makeSlug}/${m.typeSlug}/${m.seriesSlug}/${m.slug}${assembly && /^[a-z0-9-]+$/.test(assembly) ? `/${assembly}` : ""}` : `/${locale}/catalog`;
  return NextResponse.redirect(new URL(path, request.url), 301);
}
