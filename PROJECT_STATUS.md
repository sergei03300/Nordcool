# Project status (working name: parts-shop)

Custom e-commerce site for refrigeration trailer/truck parts (Thermo King, Carrier Transicold aftermarket).
Brand name and domain: not chosen yet.

## Decisions
- Stack: Next.js 16 (App Router) + TypeScript + Tailwind CSS 4, PostgreSQL 16, Drizzle ORM.
- Prisma was dropped: its CLI must download engine binaries from binaries.prisma.sh, which the build sandbox cannot reach.
- Locales: ru and pl first; cs, sk, en, de, lt later. Translations live in *_translations tables, so no schema change is needed to add a language.
- Prices stored in PLN gross, VAT 23% by default.
- Competitor price tracking fields exist on products for the "3% below competitor" rule (rule not yet implemented).
- Payments: Przelewy24 (planned). Delivery: InPost Shipx first (planned).

## Done
- Project scaffold (Next.js, Tailwind, ESLint, TypeScript).
- Database schema in src/db/schema.ts: brands, categories, products, product translations, aliases (OEM/interchange/competitor numbers), equipment models, product compatibility, product relations (analog/accessory/kit/replaces), articles with translations, orders and order items.
- Migration drizzle/0000_init.sql applied to local DB `parts_shop`.
- scripts/seed-test.ts: TEST DATA ONLY, verifies search by number, relations and compatibility queries.

## Next steps
1. Catalog import from the user's spreadsheet (CSV/XLSX) with validation report.
2. Admin panel (protected) for products, prices, relations, compatibility.
3. Design system and storefront pages: home, catalog, product card, search by number, cart, checkout.
4. Przelewy24 and InPost sandbox integrations.
5. SEO: metadata, sitemap, hreflang, Product schema.org, redirects.
6. Legal pages (regulamin, RODO privacy policy, returns, cookie consent).

## Local setup
- PostgreSQL 16 running locally; DB `parts_shop`, user `parts` (dev password only in .env, not committed).
- `npx drizzle-kit migrate` applies migrations; `npx tsx scripts/seed-test.ts` loads test data.

## Open questions for the owner
- Brand/product name and domain.
- Full catalog file (even partial), and the competitor name and where its prices come from.
- Company details for invoices and legal pages.
- Hosting and payment accounts (to be created by the owner; no secrets in chat).

## Added 2026-12-10
- docs/BUSINESS_RULES.md: scope, languages, pricing rule, catalog process, legal checklist.
- docs/CATALOG_TEMPLATE.csv: column layout for the owner's catalog (data/catalog.csv, to be created by the owner).
- src/lib/pricing.ts + pricing.test.ts: price rule (our net = competitor net x 0.97, gross = net x 1.23), integer arithmetic, tests pass.
- Competitor for pricing: tk.istore.pl (net prices shown next to gross).
