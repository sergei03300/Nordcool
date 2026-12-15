import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { notFound } from "next/navigation";
import { locale as localeParam } from "next/root-params";
import { Suspense } from "react";
import "../../globals.css";
import { CartProvider } from "@/components/shop/cart-context";
import { CartBadge } from "@/components/shop/cart-widgets";
import { ChatWidget } from "@/components/shop/chat-widget";
import { CookieNotice } from "@/components/shop/cookie-notice";
import { LangSwitch } from "@/components/shop/lang-switch";
import { isShopLocale, SHOP_LOCALES } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { LEGAL_PAGES } from "@/lib/legal";
import { INFO_PAGES } from "@/content/info";
import { SearchBox } from "@/components/shop/search-box";
import { UNIT_MAKES } from "@/lib/unit-tree";
import { Analytics } from "@/components/shop/analytics";
import { SITE_INDEXABLE, SITE_NAME, SITE_URL } from "@/lib/site";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext", "cyrillic"] });

export function generateStaticParams() {
  return SHOP_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await localeParam();
  if (!isShopLocale(locale)) return {};
  const t = getDictionary(locale);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${SITE_NAME} — ${t.brandTagline}`, template: `%s | ${SITE_NAME}` },
    description: t.home.heroText,
    openGraph: { siteName: SITE_NAME, locale: locale === "pl" ? "pl_PL" : "ru_RU", type: "website" },
    // Off until SITE_INDEXABLE=true (the catalog is a demo for now).
    robots: SITE_INDEXABLE ? { index: true, follow: true } : { index: false, follow: false },
    // Search Console / Bing Webmaster Tools ownership (HTML tag method). Codes come from those services.
    verification: {
      google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
      other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
    },
  };
}

export default async function ShopLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await localeParam();
  if (!isShopLocale(locale)) notFound();
  const t = getDictionary(locale);

  return (
    <html lang={locale} className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Analytics />
        <CartProvider>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-brand-900">{t.nav.skip}</a>
          <header className="bg-brand-900 text-white">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
              <Link href={`/${locale}`} className="flex items-center gap-2">
                <svg aria-hidden width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2" /></svg>
                <span className="text-xl font-bold tracking-wide">{SITE_NAME.toUpperCase()}</span>
              </Link>
              {/* Phones: logo + account/cart/language on the first row, then search, then the menu. md+: one row. */}
              <div className="ml-auto flex items-center gap-1 md:order-last md:ml-0">
                <Link href={`/${locale}/account`} className="flex items-center gap-1.5 rounded-md px-2 py-2 text-sm hover:bg-white/10 sm:px-3">
                  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
                  <span className="sr-only lg:not-sr-only">{t.account.nav}</span>
                </Link>
                <CartBadge href={`/${locale}/cart`} label={t.nav.cart} />
                <Suspense fallback={null}>
                  <LangSwitch current={locale} />
                </Suspense>
              </div>
              <SearchBox locale={locale} placeholder={t.search.placeholder} label={t.nav.search} button={t.search.button} allResults={t.search.allResults} />
              <nav aria-label={t.nav.menu} className="order-last -mx-2 flex w-full flex-wrap items-center gap-1 text-sm md:order-none md:mx-0 md:w-auto">
                <Link href={`/${locale}/catalog`} className="rounded-md px-2 py-2 hover:bg-white/10 sm:px-3">{t.nav.catalog}</Link>
                {UNIT_MAKES.map((m) => (
                  <Link key={m.slug} href={`/${locale}/${m.slug}`} className="rounded-md px-2 py-2 hover:bg-white/10 sm:px-3">{m.name}</Link>
                ))}
                <Link href={`/${locale}/blog`} className="rounded-md px-2 py-2 hover:bg-white/10 sm:px-3">{t.nav.blog}</Link>
              </nav>
            </div>
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-900">{t.home.demo}</div>
          </header>
          <main id="main" className="mx-auto min-h-svh w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
          <footer className="border-t border-zinc-200 bg-zinc-50">
            <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-4 px-4 py-6 text-xs text-zinc-500">
              <span>© {SITE_NAME} · {t.brandTagline}</span>
              <nav aria-label={t.footer.info} className="flex flex-wrap gap-4">
                {INFO_PAGES.map((page) => <Link key={page} href={`/${locale}/info/${page}`} className="hover:text-zinc-900">{t.info[page]}</Link>)}
                <Link href={`/${locale}/contact`} className="hover:text-zinc-900">{t.footer.contact}</Link>
              </nav>
              <nav aria-label={t.nav.legal} className="flex flex-wrap gap-4">
                {LEGAL_PAGES.map((page) => <Link key={page} href={`/${locale}/legal/${page}`} className="hover:text-zinc-900">{t.legal[page]}</Link>)}
              </nav>
              <span>{t.footer.demo}</span>
            </div>
          </footer>
          <ChatWidget
            locale={locale}
            termsHref={`/${locale}/legal/terms`}
            t={{ ...t.chat, deliveryMethods: t.checkout.deliveryMethods, paymentMethods: t.checkout.paymentMethods, subtotal: t.checkout.subtotal, deliveryCost: t.checkout.deliveryCost, total: t.checkout.total }}
          />
          <CookieNotice text={t.cookie.text} more={t.cookie.more} ok={t.cookie.ok} href={`/${locale}/legal/cookies`} />
        </CartProvider>
      </body>
    </html>
  );
}
