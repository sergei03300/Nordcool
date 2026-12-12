# Deployment

The shop is one Next.js app plus PostgreSQL 16 plus a folder (or bucket) for product photos.
Planned setup (2026-12-11): OVHcloud VPS (Warsaw/EU) with Docker, Cloudflare in front, domains briholm.pl (main) and briholm.com (redirect). This page lists what any option needs and the ready Docker setup.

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
git clone <repo> briholm && cd briholm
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

## Private preview (staging) for the owner only

The site is not public until the owner allows it. For viewing it, run it on the server behind Cloudflare Tunnel + Cloudflare Access (both free):

1. Server: Docker setup above with `SITE_INDEXABLE` unset (pages send `noindex`, robots.txt disallows everything). The app port is bound to 127.0.0.1 only; open no ports except SSH.
2. Cloudflare Zero Trust -> Networks -> Tunnels -> create tunnel `briholm-staging`, install `cloudflared` on the server with the token shown, add a public hostname `test.briholm.pl` -> `http://localhost:3000`. The tunnel creates the DNS record itself; the server needs no public web port.
3. Zero Trust -> Access -> Applications -> Self-hosted: domain `test.briholm.pl` (whole host, includes /admin), policy "Allow" with "Emails" = the owner's address, login method "One-time PIN". Everyone else gets the Cloudflare login page; search engines see nothing.
4. `.env`: `NEXT_PUBLIC_SITE_URL=https://test.briholm.pl`, then `docker compose up -d --build`. The admin keeps its own password and 2FA on top of Access.
5. Going public later (owner's decision only): add `briholm.pl` as a second hostname without the Access policy, set `NEXT_PUBLIC_SITE_URL=https://briholm.pl`, `SITE_INDEXABLE=true`, rebuild.

Chosen setup (2026-12-12), no tunnel token needed: OVH VPS-2 (Strasbourg, Ubuntu 24.04) runs `deploy/staging-bootstrap.sh` once from the OVH KVM console (`curl -fsSL https://raw.githubusercontent.com/sergei03300/Nordcool/catalog-validation-admin/deploy/staging-bootstrap.sh -o setup.sh && sudo bash setup.sh`). The script installs Docker, Caddy and ufw, opens only 22 and 443 (443 only from Cloudflare ranges), starts the shop with random secrets and prints the admin password once. In Cloudflare: `A test -> VPS IPv4` (proxied), SSL/TLS mode "Full", and the whole host behind a login + password asked by the browser (Caddy basic auth; Cloudflare Access was blocked by a stuck card check). The admin keeps its own password.

## Domains, DNS and HTTPS (Briholm)

1. Cloudflare (free plan): add the zones briholm.pl and briholm.com. At OVHcloud, set the briholm.pl name servers to the two Cloudflare ones; briholm.com bought at Cloudflare Registrar uses them already.
2. DNS in Cloudflare:
   - briholm.pl: `A @ -> VPS IPv4` and `AAAA @ -> VPS IPv6` (proxied, orange cloud); `CNAME www -> briholm.pl` (proxied).
   - briholm.com: `A @ -> 192.0.2.1` and `CNAME www -> briholm.com` (proxied, the address is a placeholder: the redirect below answers first).
   - Mail: MX/SPF/DKIM/DMARC records from the e-mail provider (OVH Zimbra mailbox for receiving, Resend or similar for shop e-mails). Add `TXT _dmarc "v=DMARC1; p=quarantine; rua=mailto:..."`.
3. Cloudflare SSL/TLS mode: **Full (strict)**. Turn on "Always Use HTTPS" and HSTS once everything works.
4. Redirects (Cloudflare Rules -> Redirect Rules, free): `briholm.com/*` and `www.briholm.com/*` -> `https://briholm.pl/${1}` (301, keep query); `www.briholm.pl/*` -> `https://briholm.pl/${1}` (301).
5. On the server, Caddy terminates HTTPS with its own certificate and forwards to the app:

```
briholm.pl {
  reverse_proxy 127.0.0.1:3000
}
```

   Allow ports 80/443 only (ideally only from Cloudflare address ranges), SSH by key.
6. `.env`: `NEXT_PUBLIC_SITE_URL=https://briholm.pl`, `NEXT_PUBLIC_SITE_NAME=Briholm`, then `docker compose up -d --build`.
7. Before indexing: `SITE_INDEXABLE=true`, rebuild, add briholm.pl to Google Search Console and Bing Webmaster Tools, submit `/sitemap.xml`.

## Backups (Option A)

Daily database dump and photo archive, kept for 14 days. Add to the server's crontab (`crontab -e`), in the folder with docker-compose.yml:

```
30 3 * * * cd /srv/briholm && mkdir -p backups && docker compose exec -T db pg_dump -U parts parts_shop | gzip > backups/db-$(date +\%F).sql.gz && docker compose run --rm -T --entrypoint tar app czf - -C /app uploads > backups/uploads-$(date +\%F).tgz && find backups -mtime +14 -delete
```

Preview server (test.briholm.pl): `deploy/staging-bootstrap.sh` installs this as `/etc/cron.daily/briholm-backup` into `/var/backups/briholm` (OVH also keeps its own daily VPS backup). Update the preview to the latest code: `sudo briholm-update`.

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
