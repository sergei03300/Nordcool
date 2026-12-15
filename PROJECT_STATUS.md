# Project status: Briholm (repo: parts-shop)

Custom e-commerce site for refrigeration trailer/truck parts (Thermo King, Carrier Transicold aftermarket).
Brand: **Briholm** (umbrella brand, chosen by the owner 2026-12-11). Domains: briholm.pl (main shop), briholm.com (redirect to .pl).

## Current focus (owner, 2026-12-10)
- The catalog and prices are virtual (placeholder). Real supplier price lists come later; trade and pricing rules will be set when goods arrive.
- Do not spend effort on pricing edge cases or catalog data quality now.
- Focus: site structure, product cards, product relations (analogs, accessories, compatibility), admin management, and all functions working together.
- `npm run demo:enrich` fills demo names/descriptions (ru, pl), relations and sets products active. DEMO DATA ONLY.

## Catalog by make (owner's decision, 2026-12-14) — replaces the category catalog
Owner: remove the home quick sections "Расходники для ТО" and "Срочные запчасти"; the top level is only two makes, Thermo King and Carrier Transicold, and the catalog tree unfolds from there. References: tk.istore.pl, fridayparts.com, parts.thermoking.com.
- Tree: make → unit type (trailer, truck, container, APU and bus) → series → model → assembly node. Tables `unit_makes`, `unit_types` (+ translations), `unit_series`; `equipment_models.series_id/slug/sort_order`; `assemblies.parent_id` (two levels, e.g. Engine → Filters / Belts / Gaskets / Fuel and exhaust). Migration `drizzle/0013_catalog_tree.sql`.
- Default tree in `src/lib/unit-tree.ts` (10 TK series, 8 Carrier series, 58 models; 14 nodes in the owner's order: compressor; engine with filters, belts, gaskets, fuel/exhaust; electrics and sensors; fans and motors; refrigeration circuit with condenser, evaporator; controllers and displays; repair kits; body). `syncUnitTree` creates what is missing and never overwrites admin edits; runs on container start (Dockerfile CMD), in every catalog import and via `npm run catalog:tree`. Old node slugs `drive` and `fuel-exhaust` are renamed to `engine-belts` / `engine-fuel-exhaust` (still accepted in CSV).
- One part fits many models through `product_compatibility` (unchanged): it shows under every model without duplicates.
- Shop URLs (slugs are language-neutral, same in pl and ru): `/pl/catalog` (whole tree), `/pl/thermo-king`, `/pl/thermo-king/trailer`, `/pl/thermo-king/trailer/slxi` (models, nodes as `?node=` filter, all parts), `/pl/thermo-king/trailer/slxi/slxi-300` (nodes + parts + characteristic filters), `/pl/thermo-king/trailer/slxi/slxi-300/engine-filters`. Breadcrumbs + BreadcrumbList on every level; filtered/paged lists and empty node pages are noindex.
- Part-number search (OEM and interchange numbers) at the top of the home page and every catalog page (`NumberSearch` in `src/components/shop/catalog-tree.tsx`).
- Home: hero with number search, then only two make cards (unit types and series under each). Header menu: Katalog, Thermo King, Carrier Transicold, Porady.
- Product page: breadcrumbs follow the first compatible model (catalog / make / series / model / node); compatibility grouped by make and series, links open the model's node page; characteristic values link to that node page filtered by the value.
- Old addresses: `/pl/c`, `/pl/c/<slug>`, `/pl/models` → 301 to `/pl/catalog` (next.config.ts); `/pl/models/<id>` → 301 to the model page in the tree (route handler; `?assembly=` is kept as the node). Sitemap and llms.txt list the tree; guides link to the catalog.
- Admin: new "Марки и серии" (`/admin/tree`: makes, unit types, series); "Модели техники" grouped by series, with series select and slug, models without a series flagged; "Узлы" with a parent select shown as a tree. Products list: filters by node and by model, "Узел" column; bulk "add / remove all models of a series". Product card: models grouped by make and series. The category select and `/admin/categories` were removed (the `categories` table and `products.category_id` stay in the DB, unused).
- CSV: `category_slug` is no longer required (accepted and ignored, not exported). New warning `model_not_in_tree` when a "Make|Model" is not in the tree. `data/catalog.csv` now names real models (e.g. "Thermo King|SLXi-300"); wrong demo links (Carrier SLXi, Thermo King Vector) fixed.
- Demo data (`npm run demo:enrich`): nodes from the component name; consumables (filters, belts) as accessories; DEMO compatibility with some truck/container/APU models so every branch shows parts; old demo models outside the tree with no parts are deleted.
- Not deployed to test.briholm.pl yet (needs the owner's go-ahead). After deploy: run `catalog:import` + `demo:enrich` on the server to move demo parts to the new models.
- Model list per series is a starting set from public maker information; the owner can correct it in the admin.

## Chat assistant on Mastra (owner's request, 2026-12-15)
Owner: chat widget on the site + AI agent on Mastra deployed on the VPS; consults on how the shop works and places orders in the customer's account. Model: Claude (owner chose Anthropic, 2026-12-15), default `anthropic/claude-sonnet-5-5`.
- Widget: round button bottom right on every shop page (pl/ru), full screen on phones, panel on desktop; history kept in the browser; links to the shop open in the same tab. Hidden unless the shop has AGENT_SECRET (GET /api/chat).
- Assistant: separate service `agent/` (Mastra 1.89, own Dockerfile, compose service `assistant` under profile "assistant", no public port). Memory in the shop DB, schema `assistant`. Details and diagram: agent/README.md.
- Tools (through the shop's /api/agent/<tool>): search by number/name, product card with compatibility and relations, catalog tree with models, parts for a model, delivery/payment/info pages and links, browser cart contents, profile, my orders, order details, prepare_order.
- Ordering: only for signed-in customers. The assistant prepares a signed proposal (prices from the DB, missing fields from the profile); the customer presses "Confirm order" on the card; /api/chat/confirm checks the session, the proposal's customer, unchanged total and one-time use, then creates the order through the same code as the checkout (`src/lib/shop/checkout.ts`, extracted from the checkout action). Order e-mails as usual.
- Safety: identity only from shop-signed tokens (never from the model), thread ids tied to the visitor, same-origin check on POSTs, limits 40 msgs/visitor/hour and 3000/day, model key only in assistant.env.
- Tested locally end to end with a scripted model stub (agent/test/stub-llm.mjs): search, order card, confirm, order created, "my orders", guest refused, replay refused, cross-site POST refused; desktop and 360 px screenshots.
- Privacy and cookie policy (pl, ru) mention the chat, the nc_chat cookie and Anthropic as a recipient outside the EEA.
- Server: `sudo briholm-update`, then `sudo briholm-assistant on` (asks for the key on the server, hidden input). Also `status`, `logs`, `key`, `off`.
- LIVE on test.briholm.pl since 2026-12-15 (owner ran deploy/enable-assistant.ps1; the server-side test message passed). Anthropic key: no expiry, owner's limit $10/month. Re-run the same PowerShell command to replace the key; `sudo briholm-assistant test|logs|off` on the server.
- Needed from the owner: confirm the chat history retention (12 months placeholder) with the lawyer along with the other legal texts.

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
1. ~~Catalog import with validation report~~ (done 2026-12-10, see below).
2. ~~Admin panel (protected) for products, prices, relations, compatibility~~ (done 2026-12-10, see below). Orders, categories, models, CSV export, articles and photo upload added too.
3. ~~Design system and storefront pages~~ (done 2026-12-10, see below). Later: real photos. Filters by characteristics and customer accounts done.
4. Przelewy24 and InPost sandbox integrations: POSTPONED by the owner (2026-12-10), will be connected later.
5. ~~SEO~~ (done 2026-12-10, see below).
6. ~~Legal pages~~ drafts done 2026-12-10; need seller details and a lawyer's review before launch.

## Local setup
- PostgreSQL 16 running locally; DB `parts_shop`, user `parts` (dev password only in .env, not committed).
- `npx drizzle-kit migrate` applies migrations; `npx tsx scripts/seed-test.ts` loads test data.
- `npm run catalog:validate` checks data/catalog.csv; `npm run catalog:import` validates, then loads it (replaces catalog tables).
- `npm test` runs the unit tests.
- Admin: set ADMIN_PASSWORD (and optionally ADMIN_USER, default "admin", and ADMIN_TOTP_SECRET from `npm run admin:2fa`) in .env, then open /admin. Without ADMIN_PASSWORD the admin answers 503.

## Needed from the owner (development continues without it; placeholders stay)
- OWNER RULE (2026-12-11): the site must not be reachable on the internet until the owner allows it. No deploy, no DNS record to a running site, SITE_INDEXABLE stays off.
- Company details after registration: name, full address, NIP, REGON, register entry, phone, return address (COMPANY_* in .env; highlighted on legal pages).
  Temporary (owner, 2026-12-10): COMPANY_EMAIL = owner's e-mail, COMPANY_ADDRESS = "Warszawa". Set them in .env / hosting env only; the repo is public, so the e-mail is not committed.
- Lawyer's review of the legal page drafts; decisions marked [DO UZUPEŁNIENIA]: payment term, order processing time, EU delivery, B2B warranty exclusion.
- Real catalog and supplier price lists; pricing/trade rules when goods arrive.
- Przelewy24 and InPost accounts (sandbox first) when the owner decides to connect them.
- Company bank account for transfers (COMPANY_BANK_ACCOUNT, COMPANY_BANK_NAME) and the payment term (7 days now).
- Delivery prices, pickup hours, shipping time: the owner can now set them in /admin/settings (placeholders 15.99 / 19.99 / 0 PLN until then).
- Invoicing service with KSeF support (accountant's choice), to be connected to orders.
- Domains and hosting (brand Briholm chosen 2026-12-11). Checked 2026-12-11: briholm.pl and briholm.com are free (NASK and Verisign registries), 0 EUIPO marks for "briholm".
  - briholm.pl at OVHcloud, 2 years: 54.99 PLN net / 67.64 PLN gross (renewal 58.99 net/year; DNSSEC and one Zimbra mailbox included). BOUGHT 2026-12-11 (OVH order #266084047, owner's individual account).
  - briholm.com at Cloudflare Registrar: 11.17 USD/year, renewal at the same price. BOUGHT 2026-12-11 (owner's Cloudflare account, auto-renew on, expires 2027-12-12). briholm.pl zone added to Cloudflare Free with NO records (nameservers otto/veronica.ns.cloudflare.com, to be set at OVH once the .pl domain is created).
  - Server: OVHcloud VPS-2 (4 vCores, 8 GB, 75 GB NVMe, Strasbourg, Ubuntu 24.04), monthly without commitment, 44.53 PLN gross/month. PAID 2026-12-12 (OVH order #266087468). VPS-1 was only offered in Canada.
  - DONE 2026-12-12: briholm.pl nameservers at OVH -> Cloudflare (zone active, Universal SSL active). DNSSEC at OVH turned off; re-enable it in Cloudflare later.
  - Going public (owner's decision only): set NEXT_PUBLIC_SITE_URL=https://briholm.pl, SITE_INDEXABLE=true, rebuild; briholm.com 301 -> briholm.pl.
- E-mail sending service (SMTP or an API like Resend/Postmark) and a sender address on the shop domain: needed for order confirmation e-mails, password reset by e-mail and e-mail verification. Everything is built and tested with a local test SMTP server; only SMTP_URL and MAIL_FROM are missing (see .env.example). Until then e-mails wait in /admin/mail and admins can reset passwords by hand (/admin/customers).
- Product photos (upload works in the admin; real photos needed). Hosting choice also decides photo storage: local disk now, S3-compatible bucket later.

- Later, before launch (nothing blocks development): Google Search Console + Bing Webmaster Tools (verification codes), Plausible analytics (script URL), e-mail service (Resend or SMTP) with DNS records in Cloudflare.

## Private preview (staging), live 2026-12-12
- https://test.briholm.pl: whole site behind a browser login (Caddy basic auth, login `briholm`) + the admin's own password; pages send noindex; the server accepts HTTPS only from Cloudflare, SSH only by the owner's key.
- Cloudflare Zero Trust (Access) could not be activated: the $0 card check got stuck at "awaiting bank confirmation". Basic auth replaces it; Access can be added later.
- Server setup is one script: `deploy/staging-bootstrap.sh` (Docker, PostgreSQL, Caddy, ufw, random secrets, demo catalog). Update to the latest code: `sudo briholm-update` on the server. Daily DB backup to /var/backups/briholm (14 days) and automatic security updates are set up by the script (active after the next `briholm-update`).
- Passwords are only on the server (/opt/briholm/.env, /opt/briholm/.preview-password, root only) and with the owner.

## Open questions for the owner
- Full catalog file (even partial), and the competitor name and where its prices come from.
- Company details for invoices and legal pages.
- Hosting and payment accounts (to be created by the owner; no secrets in chat).

## Added 2026-12-10
- docs/BUSINESS_RULES.md: scope, languages, pricing rule, catalog process, legal checklist.
- docs/CATALOG_TEMPLATE.csv: column layout for the owner's catalog (data/catalog.csv, to be created by the owner).
- src/lib/pricing.ts + pricing.test.ts: price rule (our net = competitor net x 0.97, gross = net x 1.23), integer arithmetic, tests pass.
- Competitor for pricing: tk.istore.pl (net prices shown next to gross).

## Added 2026-12-10 (session 2)
- Catalog validation: src/lib/catalog.ts (CSV parser, rules, report), scripts/validate-catalog.ts.
  Errors block the import (bad SKU/price/category/status/numbers/URLs, unknown relation SKUs, bad "Make|Model").
  Warnings list what a card still lacks (PL name, descriptions, dimensions, photos), duplicate OEM numbers and products priced below landed cost.
  Report: docs/CATALOG_VALIDATION.md; per-row list: data/catalog-validation.csv.
- Current catalog: 419 rows, 0 errors. 37 rows share an OEM number with another row: check for duplicates.
- Import now also loads PL names/descriptions, interchange numbers, relations, dimensions, images, row status and PL category names, in one transaction.
- Admin panel at /admin, sign-in form /admin-login with optional 2FA (since 2026-12-11; was HTTP Basic auth), checked in src/proxy.ts and again in every server action:
  product list with search by SKU/OEM (ignores spaces and dashes)/name, filters, pagination, bulk status change, "recalculate all prices";
  product edit page: status, competitor net price with live -3% preview, VAT, stock, weight/dimensions, photos, RU/PL texts and SEO, OEM/interchange/competitor numbers, relations by SKU, compatibility (+ add new models).
- Next.js 16 note: cacheComponents is on, so DB reads in pages sit inside <Suspense>; admin layout sets `instant = false`.

## Pricing rule: never below cost (owner's decision, 2026-12-10)
- The price must never be below landed cost. When competitor net x 0.97 is below cost, the -3% rule does not apply: our net = landed cost + 20% (MIN_MARKUP_PERCENT in src/lib/pricing.ts, owner's choice), rounded up to the grosz. Items whose -3% price is at or above cost keep -3%, even with a margin under 20% (9 such items now).
- products.landed_cost_pln (migration drizzle/0001_product_landed_cost.sql) stores the net landed cost. Import takes it from the optional catalog column `landed_cost_pln`, else from data/prices.csv.
- Applies in: quotePrice(), import, admin save, "recalculate all prices", scripts/recalc-pricing.ts (data/prices.csv has a price_rule column).
- Affected now: NC-0004, NC-0005, NC-0391, NC-0395, NC-0398. The competitor sells them below our cost, so our price is above theirs.

## Storefront (step 3, 2026-12-10)
- Routes: /{locale} with locale pl (default) and ru; "/" redirects by Accept-Language (src/proxy.ts). Dictionaries: src/i18n/dictionaries.ts (add cs/sk/en/de/lt there and in src/i18n/config.ts).
- Two root layouts: src/app/(shop)/[locale]/layout.tsx (shop) and src/app/admin/layout.tsx (admin).
- Pages: home (search, categories, models), /c (categories), /c/[slug] (filter by model, pagination), /models and /models/[id] (parts for a unit, filter by category),
  /p/[slug] (price gross/net, OEM numbers linking to search, compatibility linking to model pages, analogs both ways, replaces, kit, accessories, schema.org Product JSON-LD, hreflang alternates; a slug from the other language redirects),
  /search (exact number match first, ignores spaces/dashes), /cart (localStorage, fresh prices from DB), /checkout (InPost locker / courier / pickup), /order/[number].
- Only products with status "active" are shown; admin status changes apply immediately (no caching yet).
- Orders: prices are re-read from the DB on checkout; stored in orders/order_items with status "pending". Payment not connected; stock is not decremented yet.
- Delivery prices are placeholders in src/lib/shop/orders.ts (15.99 / 19.99 / 0 PLN gross).
- Admin: /admin/orders list and detail with status change; product edit links to the shop card.
- Whole site is noindex while the catalog is a demo (remove robots in the shop layout at launch).
- Demo data note: the import creates "SLXi"/"SL" models under both makes (from the source sheet); fix with the real catalog.

## SEO and legal (steps 5-6, 2026-12-10)
- Settings in .env (see .env.example): NEXT_PUBLIC_SITE_URL (domain), SITE_INDEXABLE (false = noindex everywhere + robots.txt disallow; set true at launch), COMPANY_* seller details.
- src/app/sitemap.ts: every shop URL in both languages with hreflang (read from DB per request). src/app/robots.ts.
- Every shop page has canonical + hreflang (pl, ru, x-default=pl) via localeAlternates() in src/lib/site.ts. Filtered/paged category lists are noindex,follow; search, cart, checkout and order pages are noindex.
- Product pages: schema.org Product JSON-LD, Open Graph. Old product slugs redirect by the SKU at the end of the slug (name part can change in admin).
- Legal pages /{locale}/legal/{terms|privacy|returns|cookies}: DRAFT texts in src/content/legal-pl.ts (binding) and legal-ru.ts (translation). Seller fields come from COMPANY_*; empty ones are highlighted. Marked [DO UZUPEŁNIENIA] where the owner must decide (payment, delivery times, B2B warranty).
- Checkout requires accepting the terms and privacy policy; button text "Zamówienie z obowiązkiem zapłaty" (Polish consumer law).
- Cookie notice: only necessary storage (cart in localStorage), so it is an information notice. Replace with opt-in consent when analytics/marketing is added.

## Admin catalog management (2026-12-10)
- Products: create (/admin/products/new, starts as draft), category select on the edit page, delete with confirmation (orders keep their copy; "Archive" status is the soft option).
- /admin/categories: create/edit ru+pl names, SEO descriptions, slug, order, visibility; delete only when empty.
- /admin/models: create/edit make, model, series, years; merge a duplicate into another model (moves compatibility); delete with confirmation.
- /admin/export: whole catalog as CSV in the import format (+ landed_cost_pln). Export -> edit -> `npm run catalog:import` round-trips (validated: 0 errors).

## Articles / blog (2026-12-10)
- Table article_products (migration drizzle/0002_article_products.sql) links articles to products.
- Admin /admin/articles: list, create/edit ru+pl (title, slug, excerpt, Markdown body, SEO), status (active = published), publish date, cover URL, linked products by SKU; delete.
- Shop: /{locale}/blog list, /{locale}/blog/[slug] with linked parts; product pages show an "Articles" block. An article appears only in languages it has text in.
- Markdown is parsed into a tree (src/lib/markdown.ts), no raw HTML; links only http(s) or site-relative.
- SEO: sitemap entries, canonical/hreflang per available language, Article JSON-LD.
- `npm run demo:enrich` adds one demo article (pl, ru) linked to 8 consumables.

## Assemblies (2026-12-10, idea from the owner's reference tk78.ru: model -> assembly groups -> parts)
- Tables assemblies + assembly_translations, products.assembly_id (migration drizzle/0003_assemblies.sql).
- Default groups in src/lib/catalog.ts (ASSEMBLIES): engine, compressor, condenser, evaporator, refrigeration circuit, drive, electrical, fuel/exhaust, body. Import creates them; optional catalog column `assembly_slug`; export includes it.
- Admin: /admin/assemblies (ru/pl names, order, add, delete); assembly select on the product page.
- Shop: model page lists assemblies with counts and filters by assembly; category page has an assembly filter; product page shows the assembly in breadcrumbs/specs, and compatibility links open the model page at the same assembly.
- Later idea from the same reference: exploded diagrams per model+assembly with numbered positions (needs drawings/photos).

## Product photos (2026-12-10)
- Admin product page: "Фото" block. Upload several files at once (button or drag and drop), make a photo the main one, reorder with arrows, delete, or add an external https link. Changes save immediately and do not touch unsaved edits in the main form.
- Files are checked by content (JPG, PNG, WebP, GIF; up to 10 MB; max 12 photos per product), auto-rotated, resized to max 1600 px and stored as WebP with a random name.
- Storage: `UPLOAD_DIR` (default `./uploads`, git-ignored), served at `/media/...` with long cache headers. Path traversal is blocked. `src/lib/media.ts` is the single place to switch to S3-compatible storage after the hosting choice; keep the `/media/...` URL contract or migrate URLs. Backups of the upload folder are needed on the server.
- A file is deleted when it is removed from the last product that uses it (also when a product is deleted).
- Shop: product page gallery (main photo + thumbnails); the first photo shows in catalog cards. JSON-LD uses absolute photo URLs.
- CSV import/export accepts `/media/...` paths in `image_urls` besides http(s) links.

## Product characteristics (2026-12-10)
- Shared dictionary in /admin/attributes ("Характеристики"): code, RU/PL name, type (text or number), unit, "filter" flag, order. Values are language-neutral (12, R404A, 3/8" SAE); only names are translated. Switching a characteristic to "number" is refused while products hold non-numeric values.
- Product edit page: one field per characteristic (empty = not set; numbers accept a comma).
- Shop: characteristics table on the product page (filterable values link to the category filtered by that value), JSON-LD additionalProperty. Category pages show filters for characteristics that products in the current list have; values of one characteristic are OR-ed, different characteristics AND-ed; counts respect the other selected filters. Filtered pages are noindex, filter links nofollow.
- CSV: optional column `specs` = `code=value;code=value`. Import stops on unknown codes or invalid numbers; the dictionary is not truncated by the import. Export writes the column, so export -> import keeps characteristics (checked: 554 values).
- DEMO: `npm run demo:enrich` creates 9 demo characteristics (voltage, refrigerant, connection, diameter, belt length/profile, engine, compressor, material) with values picked by component. Real values come with the supplier data.
- Later: filters on the model page and in search, numeric range filters if a characteristic gets many values.

## Customer accounts (2026-12-11)
- Shop: /[locale]/account (orders, profile with default delivery address, password change, account deletion), /account/login, /account/register. Header link "Кабинет / Konto". Guest checkout stays.
- Checkout: signed-in customers get their data pre-filled, the order is linked to the account (orders.customer_id), the account e-mail is always used, and "save to my profile" updates the profile.
- Security: scrypt password hashes (Node built-in), random session token in an httpOnly SameSite=Lax cookie (`nc_session`, 30 days, Secure in production), only its SHA-256 stored in customer_sessions; 5 failed logins lock the account for 15 minutes; same response time for unknown e-mails; `next` redirect limited to the shop's own paths; password change and admin reset sign out all devices. Deleting an account keeps orders (customer_id becomes null) for accounting.
- Guest orders are NOT attached to an account with the same e-mail, because e-mails are not verified yet.
- Password reset by e-mail: /account/forgot -> one-time link valid 1 hour (only its hash stored, max 3 per hour, same answer for unknown e-mails) -> /account/reset. Works as soon as the mail service is set.
- Admin: /admin/customers (search, orders, totals), customer page with unlock and "reset password" (temporary password shown once). Order page shows whether the order came from an account.
- Legal drafts (pl, ru): account service in the terms, account data and session cookie in privacy and cookies policies. Lawyer review still needed.

## E-mails (2026-12-11)
- Outbox pattern: every e-mail is stored in mail_outbox first, then sent through SMTP (nodemailer) right after the request (`after()`), with up to 5 attempts. Without SMTP_URL + MAIL_FROM nothing is sent and e-mails wait as "pending".
- E-mails (ru/pl, HTML + text, user input escaped): order confirmation to the customer, new-order notice to the shop (ORDER_NOTIFY_EMAIL, default COMPANY_EMAIL; Russian), order status change (admin checkbox "Уведомить покупателя письмом", on by default), welcome after registration, password reset link.
- Admin: /admin/mail (filter by status, preview in a sandboxed frame, text version, send pending, retry failed); order page lists its e-mails.
- Checked end to end with a local test SMTP server: 7 of 7 e-mails delivered. No real e-mail was sent.
- Needed from the owner: an e-mail service and sender address (see "Needed from the owner").

## Quality work (2026-12-11)
- Security headers include a Content Security Policy (own scripts and connections only; checked: no console errors on shop and admin pages).
- Accessibility: axe-core shows 0 violations on 13 shop pages (re-checked 2026-12-11 with contact, info pages, checkout payment step and search suggestions) at 1280px and 390px (contrast, landmarks, skip link, labelled cookie dialog, decorative card images). Header fits a 390px phone (account and cart become icons).
- Search speed: expression indexes for the normalised OEM/SKU search (exact match uses the index).
- Browser tests in the repo: `npm run e2e` (Playwright, 31 scenarios: shop, checkout, filters, models, blog, accounts, password reset answer, admin sections, product edit + photo upload, CSV export, overview, sitemap/robots/canonical). See README. Unit tests: `npm test`.
- Admin overview (/admin/overview, first item in the menu): orders today/7/30 days, what needs attention (unpaid, to ship, pending/failed e-mails), customers, catalog status, card completeness (no photo, no PL card, no description, no characteristics, no models, no assembly, no cost, no weight, out of stock) with links to the filtered product list. The product list has the same "Заполненность" filter.

## Deployment package (2026-12-11)
- Dockerfile + docker-compose.yml (app + PostgreSQL 16 + volume for photos), migrations on start, `/api/health`. Guide: docs/DEPLOY.md (Docker on an EU VPS, or a managed platform with S3 storage for photos).
- Checked in Docker: image builds, migrations apply, catalog import runs inside the container, all 20 e2e tests pass against the container (including photo upload).
- Needed from the owner: hosting choice (see docs/DEPLOY.md), domain.

## Safe catalog import (2026-12-11)
- FIXED a data-loss risk: the old import did `TRUNCATE products ... CASCADE`, which would also wipe order lines, article links, photos and admin edits on a live shop. The import is now an update by SKU (src/lib/catalog-import.ts): new SKUs are created, known SKUs updated, nothing is deleted.
- Empty cell = keep the current value; filled cell = replace. Characteristics merge per code. Prices are recalculated (−3%, never below cost + 20%). Default categories/assemblies are created only when missing (admin renames stay).
- Optional "full catalog" mode archives products missing from the file (`--archive-missing` in the CLI, a checkbox in the admin).
- Files may reference SKUs, categories and assemblies that already exist in the database (partial supplier price lists work).
- Admin: /admin/import ("Импорт CSV" on the products page): check first (no changes), then import; errors and warnings are listed. Round trip export -> import tested in e2e.

## Bulk editing (2026-12-11)
- Product list: tick products (or "все на странице") and change status, category, assembly, a characteristic value (empty = remove), or add/remove a compatible equipment model in one step.

## Shop extras (2026-12-11)
- "Недавно просмотренные / Ostatnio oglądane" strip on the product page and the home page (stored in the visitor's browser only, last 12 products, no cookie needed).
- Cart: "С этим покупают / Często kupowane razem" suggestions (accessories and kit parts linked to the cart items in the admin's product relations; active only, in stock first).
- Product page: BreadcrumbList structured data (catalog -> category -> product) for search results.
- e2e: 23 scenarios.

## Orders in the admin (2026-12-11)
- /admin/orders: search by number, e-mail, name, company, NIP or phone (digits match regardless of spaces), date range (Warsaw days), counts per status, total sum of the found orders, 50 per page.
- "Скачать CSV": the filtered orders, one row per order line (for accounting / a spreadsheet). Customer-entered text is protected against spreadsheet formula injection.
- Build no longer warns about tracing the whole project (photo storage paths marked as runtime-only).
- Order page: history (status changes with time) and internal manager notes (tracking number, agreements; the customer never sees them). Saving the same status again no longer counts as a change; the payment date is kept when an order is marked paid again.
- Packing slip "Лист комплектации" (Polish, no prices, checkboxes, number of pieces and goods weight) for printing; the admin menu is hidden when printing.
- Fixed: account and checkout pages logged a "new Date() while prerendering" error on every visit (session expiry is now checked in the database).
- e2e: 25 scenarios.

## Payments without a provider (2026-12-11)
- Checkout has a payment step: bank transfer (always) and payment at pickup (only with pickup). Przelewy24 (BLIK, cards) will be one more option in src/lib/shop/payments.ts when connected.
- Bank transfer: the order page and the confirmation e-mail show recipient, IBAN, amount and the order number as the transfer title, with a payment term (PAYMENT_DAYS = 7, placeholder). Without COMPANY_BANK_ACCOUNT the customer is told the details come by e-mail. The staff e-mail and the admin order page show the payment method; the admin marks the order "Оплачен" when the money arrives.
- Admin overview warns when the bank account is missing or fails the IBAN check, and when e-mail is not connected.
- Terms of sale (pl/ru) §4 describe the payment methods; the 7-day term is marked for confirmation.
- Needed from the owner: company bank account (COMPANY_BANK_ACCOUNT, COMPANY_BANK_NAME), confirm the payment term.

## Stock (2026-12-11)
- Placing an order takes the pieces from stock (never below zero; what is missing is sold "под заказ / na zamówienie"). Each order line remembers how many pieces it took (order_items.stock_taken, migration 0009).
- Status "Отменён" or "Возврат" puts exactly those pieces back; moving the order back to an active status takes them again. The admin order page shows "Со склада" and "под заказ" per line.

## Customer pages and contact form (2026-12-11)
- Pages "Dostawa i płatność / Доставка и оплата" (prices come from the shop settings), "Najczęstsze pytania / Частые вопросы", "O nas / О нас" (src/content/info.ts), linked in the footer and listed in the sitemap. Open points are marked [DO UZUPEŁNIENIA]: pickup hours, shipping time, EU delivery.
- Contact page with seller contacts and a form (honeypot against bots, max 3 messages per e-mail per hour, consent). Messages are stored and e-mailed to the shop with Reply-To = customer. Admin: "Сообщения" (/admin/messages), new ones counted in the overview. Privacy policy covers the contact form.
- FIXED for deployment: canonical links, legal pages and contacts are pre-rendered at build time, so NEXT_PUBLIC_SITE_URL, SITE_INDEXABLE and COMPANY_* must be present when building. docker-compose now passes them from .env to the build; after changing them run `docker compose up -d --build` (docs/DEPLOY.md).
- Needed from the owner: pickup address and hours, shipping time, whether to ship to other EU countries, how long to keep contact messages (2 years now).
- Error pages: shop (pl/ru, "try again" and a code for the server logs), admin (shows the message), and a last-resort page if a layout fails.
- Checked: a crawl of 700 shop pages from /pl and /ru found no broken internal links. Docker image built with test company details: legal and contact pages and canonical links show them.
- e2e: 28 scenarios.

## Shop settings in the admin (2026-12-11)
- /admin/settings ("Настройки"): delivery methods on/off and prices, free delivery threshold, payment term for transfers, shipping time for items in stock, pickup hours (table shop_settings, migration 0011). Used by checkout, order totals (always computed on the server), e-mails, the order page and the "Dostawa i płatność" page. Until saved, the code defaults apply (15.99 / 19.99 / 0 PLN, 7 days).
- Invoices: since 2026 Polish VAT invoices go through KSeF, so the shop should hand orders to an invoicing service with KSeF support (e.g. Fakturownia, inFakt, iFirma) rather than make its own PDF invoices. Needed from the owner/accountant: which service.

## Search suggestions (2026-12-11)
- The header search shows up to 6 products while typing (number or name, exact number matches first) with photo, OEM and price; arrows + Enter open a product, plain Enter opens the full search page. Works as a normal search form without JavaScript. API: /api/suggest.
- e2e: 30 scenarios.

## Protection against fake orders (2026-12-11)
- Orders reserve stock, so placing orders is limited: 5 per e-mail per hour and 200 per hour for the whole shop (the customer sees a friendly message).
- Overview shows bank-transfer orders unpaid past the payment term, with a link to the list; cancelling them returns the goods to stock. (No automatic cancellation: the owner decides.)

## Parcel tracking (2026-12-11)
- Admin order page: "Номер посылки (InPost)" next to the status. With status "Отправлен" the customer's e-mail and order page show the number with a link to InPost tracking (migration 0012). Changes are logged in the order history.
- Order page: "Zamów ponownie / Заказать снова" puts the order's products back into the cart (current prices).
- Product page: "Zapytaj o tę część / Спросите об этой детали" opens the contact form with the SKU filled in.
- e2e: 31 scenarios.

## Launch plan (owner said "запускай", 2026-12-11)
Roles: the owner handles money, legal and brand approval and pays for services when needed; everything else is done here. Goal: top positions in search (Google, and answers in AI search).

### Security
- Admin sign-in replaced HTTP Basic auth: form /admin-login, signed session cookie (12 h, httpOnly, SameSite=Strict, Secure on https), optional two-factor codes from an authenticator app (`npm run admin:2fa` -> ADMIN_TOTP_SECRET), 5 failed attempts per address = 15 min block, plus a global brake. Changing the password or the 2FA secret signs everyone out. The overview warns while 2FA is off.
- Needed from the owner: turn on 2FA on the production server (run the command, scan the code).
- Registration brake: at most 60 new accounts per hour (each sends a welcome e-mail).
- Dependencies: nodemailer 8 -> 10.6 (fixes a high-severity advisory); `npm audit --omit=dev` is clean. Checked e-mail delivery against a local SMTP server.
- GitHub: CI workflow (lint, types, unit tests, migrations, import, build, all browser tests on PostgreSQL 16), CodeQL code scanning (weekly + every PR), Dependabot (npm weekly, actions and Docker monthly).

### Technical SEO
- Structured data (schema.org JSON-LD): Organization + WebSite with site search on the home page; Product with Offer (price, stock, seller, delivery cost in Poland, 14-day returns) and BreadcrumbList on product pages; BreadcrumbList on categories, models and info pages; FAQPage on the FAQ page. Helpers in `src/lib/seo/structured.ts` (unit tests).
- Product meta description is generated from name, OEM number, models, price and stock when the product has no own SEO text (max 160 characters).
- Share image (Open Graph, 1200x630) generated for each language.
- Metadata for crawlers: Googlebot, Bingbot and AI bots (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot and others) get title/description in `<head>` before the page streams (`htmlLimitedBots` in next.config.ts); browsers keep streaming.
- Speed (Lighthouse mobile, local server): home performance 94, product 90; layout shift on product pages fixed (0.25 -> 0); accessibility and best practices 100. The local "SEO" score is low only because indexing is off without SITE_INDEXABLE.
- Brand name in one place: NEXT_PUBLIC_SITE_NAME (header, titles, e-mails, structured data, terms, share image). Default "Briholm" (since 2026-12-11; was "Nordcool"). To rename again, set it in .env and rebuild.

### AI search (GEO)
- `/llms.txt`: Markdown map of the shop for AI assistants (key facts: search by OEM, delivery and prices from the admin settings, payment, returns; categories, info pages, full FAQ, articles and models in pl and ru). Built from the database on each request; builder in `src/lib/seo/llms.ts` (unit tests).
- FAQ structured data now uses the same filled-in texts as the page (delivery prices and terms from the settings).
- AI crawlers get metadata in `<head>` (see Technical SEO). robots.txt allows all crawlers once SITE_INDEXABLE=true.

### Content
- Three buyer guides in Polish and Russian (`src/content/guides.ts`): finding a part by OEM number; replacement vs original part; pre-season check of a refrigeration unit (linked to service consumables). `npm run content:guides` copies them into the blog (safe to repeat; overwrites admin edits of these three). No invented specifications: service intervals are left to the unit's manual.
- Next ideas: guides per part group (fans, sensors, compressors) once real catalog data arrives; answers to real customer questions from /admin/messages.

### Measurement
- Search Console and Bing Webmaster Tools: set GOOGLE_SITE_VERIFICATION / BING_SITE_VERIFICATION (HTML-tag codes) and rebuild; then submit `/sitemap.xml` in both.
- Plausible analytics (no cookies, so no consent banner): set NEXT_PUBLIC_PLAUSIBLE_SRC and rebuild; the security policy allows that host automatically. Goals sent: "Add to cart", "Order" (with delivery and payment method), "Contact".
- Needed from the owner (accounts/payments): Google Search Console and Bing Webmaster Tools (free, need the domain); Plausible (paid, from about 9 EUR/month, or self-hosted on the same server for free).

## Brand Briholm (2026-12-11)
- Default brand is now Briholm (`SITE_NAME` in src/lib/site.ts, `.env.example`): header logo text, titles, e-mails, schema.org Organization/publisher, llms.txt, share image, legal pages all follow it.
- Admin titles, sign-in page, packing slip and the reply subject in /admin/messages now use SITE_NAME instead of a fixed name; authenticator label "Briholm admin".
- Placeholder catalog brand NORDCOOL -> BRIHOLM (data/catalog.csv, template, import default). Internal SKU prefix NC- kept (not shown as a brand).
- Browser storage keys renamed (cart, recently viewed, cookie notice): old demo carts are dropped, no live customers yet.
- Export file names: briholm-catalog-*.csv, briholm-orders-*.csv.
- Why the change: NORDCOOL is a registered Polish trademark (UPRP, classes 11 and 37), see the brand research doc.
