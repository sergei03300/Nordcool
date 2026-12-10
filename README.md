# Nordcool (parts-shop)

Online store for aftermarket refrigeration parts (Thermo King, Carrier Transicold). Next.js 16, PostgreSQL 16, Drizzle ORM.

Project decisions, progress and what is needed from the owner: **PROJECT_STATUS.md**. Business rules: docs/BUSINESS_RULES.md.

## Local setup
1. PostgreSQL 16 with a database `parts_shop`.
2. `cp .env.example .env` and fill in `DATABASE_URL` and `ADMIN_PASSWORD`.
3. `npm ci`
4. `npx drizzle-kit migrate`
5. `npm run catalog:import` (validates data/catalog.csv first), then `npm run demo:enrich` for demo texts and relations.
6. `npm run dev`, open http://localhost:3000 (shop) and http://localhost:3000/admin (admin).

## Checks
`npm test`, `npm run lint`, `npm run build`.
