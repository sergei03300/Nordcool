# Deployment

The shop is one Next.js app plus PostgreSQL 16 plus a folder (or bucket) for product photos.
Hosting is not chosen yet; this page lists what any option needs and the ready Docker setup.

## What the server needs

| Need | Why |
| --- | --- |
| Node.js 22 or Docker | runs the app (`next start`) |
| PostgreSQL 16 | catalog, orders, accounts, e-mail queue |
| Persistent disk for `UPLOAD_DIR` | product photos (or switch `src/lib/media.ts` to S3-compatible storage) |
| HTTPS on the shop domain | required for payments, cookies are `Secure` in production |
| Backups | database dump daily + the photo folder |
| Environment variables | see `.env.example` (ADMIN_PASSWORD, NEXT_PUBLIC_SITE_URL, COMPANY_*, SMTP_URL, MAIL_FROM, ...) |

## Option A: one server with Docker (VPS in the EU, e.g. Warsaw/Frankfurt)

```
git clone <repo> nordcool && cd nordcool
cp .env.example .env        # fill ADMIN_PASSWORD, POSTGRES_PASSWORD, NEXT_PUBLIC_SITE_URL, COMPANY_*, SMTP_*
docker compose up -d --build
docker compose exec app npm run catalog:import   # first catalog load (data/catalog.csv)
```

- The app container applies database migrations on every start, then starts the shop on `APP_PORT` (default 3000).
- Put a reverse proxy with HTTPS in front (Caddy or nginx + Let's Encrypt) that forwards the domain to that port.
- Photos live in the `uploads` volume, the database in `pgdata`. Back up both, e.g. `docker compose exec db pg_dump -U parts parts_shop > backup.sql`.
- Health check: `GET /api/health` returns `{"ok":true}` when the app and the database answer.
- Update: `git pull && docker compose up -d --build`.
- Important: `NEXT_PUBLIC_SITE_URL`, `SITE_INDEXABLE` and all `COMPANY_*` values are built into pre-rendered pages (legal pages, contacts, canonical links). docker-compose passes them to the build from `.env`; after changing any of them run `docker compose up -d --build`, a restart is not enough. Other settings (passwords, SMTP, ORDER_NOTIFY_EMAIL) only need a restart.

Checked 2026-12-11: the image builds, migrations run on start, the catalog import works inside the container, and all 20 browser tests (`npm run e2e`) pass against it, including photo upload.

## Option B: managed platform (Vercel / Railway / Render) + managed PostgreSQL

- Works with the same code. Photos must then go to object storage (S3-compatible: Cloudflare R2, Backblaze B2, AWS S3), because platform disks are not persistent: change `src/lib/media.ts` (single place) and keep the `/media/...` URLs or migrate them.
- Run `npx drizzle-kit migrate` as a release step.
- Set `NEXT_PUBLIC_SITE_URL`, `SITE_INDEXABLE` and `COMPANY_*` as build-time variables too (they are built into pre-rendered pages).

## Before launch

- `SITE_INDEXABLE=true` and the real `NEXT_PUBLIC_SITE_URL`.
- Strong `ADMIN_PASSWORD` (the admin is protected by HTTP Basic auth over HTTPS).
- Company details, lawyer-reviewed legal pages, e-mail service, Przelewy24 and InPost (see PROJECT_STATUS.md, "Needed from the owner").
