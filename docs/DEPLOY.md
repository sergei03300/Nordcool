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
docker compose exec app npm run content:guides   # buyer guides (pl/ru) into the blog; run again after they change
```

- The app container applies database migrations on every start, then starts the shop on `APP_PORT` (default 3000).
- Put a reverse proxy with HTTPS in front (Caddy or nginx + Let's Encrypt) that forwards the domain to that port.
- Photos live in the `uploads` volume, the database in `pgdata`. Back up both, e.g. `docker compose exec db pg_dump -U parts parts_shop > backup.sql`.
- Health check: `GET /api/health` returns `{"ok":true}` when the app and the database answer.
- Update: `git pull && docker compose up -d --build`.
- Important: `NEXT_PUBLIC_SITE_URL`, `SITE_INDEXABLE` and all `COMPANY_*` values are built into pre-rendered pages (legal pages, contacts, canonical links). docker-compose passes them to the build from `.env`; after changing any of them run `docker compose up -d --build`, a restart is not enough. Other settings (passwords, SMTP, ORDER_NOTIFY_EMAIL) only need a restart.

Checked 2026-12-11 (again after the day's changes): the image builds with the settings from .env, all 12 migrations run on start, catalog import and demo data work inside the container, all 31 browser tests (`npm run e2e`) pass against it, and the backup command below produces a database dump and a photo archive.

## Backups (Option A)

Daily database dump and photo archive, kept for 14 days. Add to the server's crontab (`crontab -e`), in the folder with docker-compose.yml:

```
30 3 * * * cd /srv/nordcool && mkdir -p backups && docker compose exec -T db pg_dump -U parts parts_shop | gzip > backups/db-$(date +\%F).sql.gz && docker compose run --rm -T --entrypoint tar app czf - -C /app uploads > backups/uploads-$(date +\%F).tgz && find backups -mtime +14 -delete
```

Copy the `backups` folder off the server too (e.g. the hosting provider's backup space or object storage). Restore: `gunzip -c backups/db-DATE.sql.gz | docker compose exec -T db psql -U parts parts_shop`.

## Option B: managed platform (Vercel / Railway / Render) + managed PostgreSQL

- Works with the same code. Photos must then go to object storage (S3-compatible: Cloudflare R2, Backblaze B2, AWS S3), because platform disks are not persistent: change `src/lib/media.ts` (single place) and keep the `/media/...` URLs or migrate them.
- Run `npx drizzle-kit migrate` as a release step.
- Set `NEXT_PUBLIC_SITE_URL`, `SITE_INDEXABLE` and `COMPANY_*` as build-time variables too (they are built into pre-rendered pages).

## Before launch

- `SITE_INDEXABLE=true` and the real `NEXT_PUBLIC_SITE_URL`.
- Strong `ADMIN_PASSWORD` and two-factor sign-in (`npm run admin:2fa` -> `ADMIN_TOTP_SECRET`).
- Put the app behind one reverse proxy (Caddy or nginx) that terminates HTTPS and sets `X-Forwarded-For`; the sign-in brake uses the last address in that header. Do not expose port 3000 directly.
- Company details, lawyer-reviewed legal pages, e-mail service, Przelewy24 and InPost (see PROJECT_STATUS.md, "Needed from the owner").
