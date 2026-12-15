import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { AddToCart } from "@/components/shop/cart-widgets";
import { ProductGrid } from "@/components/shop/product-card";
import { ProductGallery } from "@/components/shop/product-gallery";
import { absoluteImageUrl } from "@/lib/media";
import type { ShopLocale } from "@/i18n/config";
import { ArticleList } from "@/components/shop/article-list";
import { RecentlyViewed } from "@/components/shop/product-strips";
import { articlesForProduct } from "@/lib/articles";
import { findProductSlugBySkuSuffix, getProductAttributes, getProductBySlug } from "@/lib/shop/catalog";
import { displayValue } from "@/lib/attributes";
import { localeAlternates, SITE_NAME, SITE_URL } from "@/lib/site";
import { formatPln, netFromGross } from "@/lib/shop/format";
import { shopLocale } from "@/lib/shop/locale";
import { getShopSettings } from "@/lib/shop/settings";
import { breadcrumbList, ldJson, offerExtras, productMetaDescription } from "@/lib/seo/structured";

export async function generateMetadata({ params }: PageProps<"/[locale]/p/[slug]">): Promise<Metadata> {
  const { locale } = await shopLocale();
  const data = await getProductBySlug(locale, decodeURIComponent((await params).slug));
  if (!data) return {};
  const p = data.product;
  const description = p.seoDescription || p.shortDescription || productMetaDescription(locale, {
    name: p.name, oem: data.oem, models: data.models.map((m) => `${m.make} ${m.modelName}`),
    price: formatPln(locale, p.priceGrossPln).replace(/\s*zł$/, ""), inStock: p.stockQty > 0,
  });
  return {
    title: p.seoTitle || p.name,
    description,
    alternates: localeAlternates(locale, (l) => {
      const s = p.slugs?.[l] ?? p.slugs?.ru;
      return s ? `/p/${encodeURIComponent(s)}` : null;
    }),
    openGraph: { title: p.name, description, images: p.images?.length ? p.images : undefined, type: "website" },
  };
}

export default function ProductPage(props: PageProps<"/[locale]/p/[slug]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-zinc-100" />}>
      <Product {...props} />
    </Suspense>
  );
}

async function Product({ params }: PageProps<"/[locale]/p/[slug]">) {
  const { locale, t } = await shopLocale();
  const slug = decodeURIComponent((await params).slug);
  const data = await getProductBySlug(locale, slug);
  if (!data) {
    // The name part of a slug may change in the admin; the SKU at the end stays. Old links redirect.
    const current = await findProductSlugBySkuSuffix(locale, slug);
    if (current) permanentRedirect(`/${locale}/p/${encodeURIComponent(current)}`);
    notFound();
  }
  const { product: p, oem, interchange, models, analogs, accessories, kit, replaces } = data;
  // A slug from the other language (e.g. after switching language) -> this language's address.
  if (p.slug && p.slug !== slug) permanentRedirect(`/${locale}/p/${encodeURIComponent(p.slug)}`);

  const [articles, attrs] = await Promise.all([articlesForProduct(locale, p.id), getProductAttributes(locale, p.id)]);
  const dims = [p.lengthMm, p.widthMm, p.heightMm].every(Boolean) ? `${p.lengthMm}×${p.widthMm}×${p.heightMm} mm` : null;
  // Breadcrumbs follow the first compatible model in the tree: catalog / make / series / model / node / part.
  const home = models.find((m) => m.path);
  const seg = home?.path?.split("/").filter(Boolean) ?? [];
  const nodeHref = home?.path && p.assemblySlug ? `/${locale}${home.path}/${p.assemblySlug}` : null;
  const crumbs: [string, string][] = [
    [t.catalog.title, `/${locale}/catalog`],
    ...(home?.path ? [
      [home.make, `/${locale}/${seg[0]}`],
      [home.seriesName ?? seg[2], `/${locale}/${seg.slice(0, 3).join("/")}`],
      [home.modelName, `/${locale}${home.path}`],
    ] as [string, string][] : []),
    ...(nodeHref && p.assemblyName ? [[p.assemblyName, nodeHref] as [string, string]] : []),
    [p.name, `/${locale}/p/${p.slug}`],
  ];
  // Compatible models grouped by make and series: "Thermo King SLXi: SLXi-100, SLXi-300".
  const modelGroups = [...models.reduce((g, m) => {
    const key = `${m.make} ${m.seriesName ?? ""}`.trim();
    g.set(key, [...(g.get(key) ?? []), m]);
    return g;
  }, new Map<string, typeof models>())];
  const breadcrumbs = breadcrumbList(SITE_URL, crumbs);
  const settings = await getShopSettings();
  const locker = settings.delivery.methods.inpost_locker;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    mpn: oem[0],
    description: p.shortDescription ?? undefined,
    image: p.images?.length ? p.images.map((u: string) => absoluteImageUrl(u, SITE_URL)) : undefined,
    brand: { "@type": "Brand", name: SITE_NAME },
    additionalProperty: attrs.length
      ? attrs.map((a) => ({ "@type": "PropertyValue", name: a.name, value: a.value, ...(a.unit ? { unitText: a.unit } : {}) }))
      : undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "PLN",
      price: p.priceGrossPln,
      availability: p.stockQty > 0 ? "https://schema.org/InStock" : "https://schema.org/BackOrder",
      itemCondition: "https://schema.org/NewCondition",
      url: `${SITE_URL}/${locale}/p/${encodeURIComponent(p.slug)}`,
      seller: { "@id": `${SITE_URL}/#organization` },
      ...offerExtras(locker.enabled ? locker.pricePln : null),
    },
  };

  return (
    <div className="space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbs) }} />
      <nav aria-label="breadcrumbs" className="flex flex-wrap gap-x-1.5 text-sm text-zinc-500">
        {crumbs.slice(0, -1).map(([name, href], i) => (
          <span key={href}>{i > 0 && <span aria-hidden>/ </span>}<Link href={href} className="hover:text-brand-700">{name}</Link></span>
        ))}
      </nav>

      <div className="grid gap-8 md:grid-cols-2">
        <ProductGallery images={p.images ?? []} alt={p.name} />
        <div className="space-y-5">
          <h1 className="text-2xl font-semibold">{p.name}</h1>
          <div className="text-sm text-zinc-500">{t.product.sku}: <span className="font-mono">{p.sku}</span></div>
          <div>
            <div className="text-3xl font-bold">{formatPln(locale, p.priceGrossPln)} <span className="text-base font-normal text-zinc-500">{t.product.priceGross}</span></div>
            <div className="text-sm text-zinc-500">{formatPln(locale, netFromGross(p.priceGrossPln, p.vatRate))} {t.product.priceNet}</div>
            <div className={`mt-1 text-sm font-medium ${p.stockQty > 0 ? "text-emerald-700" : "text-amber-700"}`}>{p.stockQty > 0 ? t.catalog.inStock : t.catalog.outOfStock}</div>
          </div>
          <AddToCart id={p.id} label={t.product.addToCart} addedLabel={t.product.added} />
          <Link href={`/${locale}/contact?sku=${encodeURIComponent(p.sku)}`} className="block text-sm text-brand-700 underline" data-testid="ask-part">{t.product.ask}</Link>
          {p.shortDescription && <p className="text-zinc-700">{p.shortDescription}</p>}

          <dl className="space-y-3 rounded-lg bg-zinc-50 p-4 text-sm">
            {oem.length > 0 && <Numbers label={t.product.oem} numbers={oem} locale={locale} />}
            {interchange.length > 0 && <Numbers label={t.product.interchange} numbers={interchange} locale={locale} />}
            {models.length > 0 && (
              <div>
                <dt className="font-medium text-zinc-500">{t.product.compatibility}</dt>
                <dd className="mt-1 space-y-2" data-testid="compatibility">
                  {modelGroups.map(([group, list]) => (
                    <div key={group}>
                      <div className="text-xs text-zinc-500">{group}</div>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {list.map((m) => m.path ? (
                          <Link key={m.id} href={`/${locale}${m.path}${p.assemblySlug ? `/${p.assemblySlug}` : ""}`} className="rounded-full border border-zinc-300 bg-white px-2.5 py-1 hover:border-brand-600 hover:text-brand-700">
                            {m.modelName}
                          </Link>
                        ) : <span key={m.id} className="rounded-full border border-zinc-200 bg-white px-2.5 py-1">{m.modelName}</span>)}
                      </div>
                    </div>
                  ))}
                </dd>
              </div>
            )}
          </dl>
          <p className="text-xs text-zinc-500">{t.product.aftermarket}</p>
        </div>
      </div>

      <section className="grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="mb-2 text-lg font-semibold">{t.product.description}</h2>
          <p className="whitespace-pre-line text-zinc-700">{p.description || t.product.noDescription}</p>
        </div>
        <div>
          <h2 className="mb-2 text-lg font-semibold">{t.product.specs}</h2>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-zinc-200">
              <tr><td className="py-2 text-zinc-500">{t.product.sku}</td><td className="py-2 font-mono">{p.sku}</td></tr>
              {p.assemblyName && <tr><td className="py-2 text-zinc-500">{t.catalog.assembly}</td><td className="py-2">{p.assemblyName}</td></tr>}
              {p.weightG ? <tr><td className="py-2 text-zinc-500">{t.product.weight}</td><td className="py-2">{(p.weightG / 1000).toLocaleString(locale)} kg</td></tr> : null}
              {dims && <tr><td className="py-2 text-zinc-500">{t.product.dimensions}</td><td className="py-2">{dims}</td></tr>}
              {attrs.map((a) => (
                <tr key={a.code}>
                  <td className="py-2 text-zinc-500">{a.name}</td>
                  <td className="py-2">
                    {a.filterable && nodeHref
                      ? <Link href={`${nodeHref}?spec_${a.code}=${encodeURIComponent(a.value)}`} title={t.catalog.sameSpec} className="hover:text-brand-700 hover:underline">{displayValue(a.value, a.unit, locale)}</Link>
                      : displayValue(a.value, a.unit, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {[
        [t.product.analogs, analogs],
        [t.product.replaces, replaces],
        [t.product.kit, kit],
        [t.product.accessories, accessories],
      ].map(([title, items]) =>
        (items as typeof analogs).length ? (
          <section key={title as string}>
            <h2 className="mb-4 text-lg font-semibold">{title as string}</h2>
            <ProductGrid items={items as typeof analogs} locale={locale} t={t} />
          </section>
        ) : null,
      )}
      {articles.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-semibold">{t.blog.related}</h2>
          <ArticleList items={articles} locale={locale} readMore={t.blog.readMore} />
        </section>
      )}
      <RecentlyViewed locale={locale} t={t} currentId={p.id} />
    </div>
  );
}

function Numbers({ label, numbers, locale }: { label: string; numbers: string[]; locale: ShopLocale }) {
  return (
    <div>
      <dt className="font-medium text-zinc-500">{label}</dt>
      <dd className="mt-1 flex flex-wrap gap-2 font-mono">
        {numbers.map((n) => (
          <Link key={n} href={`/${locale}/search?q=${encodeURIComponent(n)}`} className="rounded bg-white px-2 py-0.5 ring-1 ring-zinc-200 hover:text-brand-700">{n}</Link>
        ))}
      </dd>
    </div>
  );
}
