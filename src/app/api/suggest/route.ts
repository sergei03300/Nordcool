import { type NextRequest } from "next/server";
import { isShopLocale } from "@/i18n/config";
import { searchProducts } from "@/lib/shop/catalog";

// Search suggestions for the header search box: up to 6 products, exact number matches first.
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  const l = req.nextUrl.searchParams.get("locale") ?? "pl";
  const locale = isShopLocale(l) ? l : "pl";
  if (q.length < 2) return Response.json({ items: [] });
  const { exact, other } = await searchProducts(locale, q);
  const items = [...exact, ...other].slice(0, 6).map((p) => ({
    sku: p.sku, name: p.name, href: `/${locale}/p/${p.slug}`, price: p.priceGrossPln, oem: p.oem, inStock: p.stockQty > 0, image: p.image,
  }));
  return Response.json({ items }, { headers: { "Cache-Control": "public, max-age=60" } });
}
