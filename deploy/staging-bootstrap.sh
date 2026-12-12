#!/usr/bin/env bash
# Private preview server (staging) for the owner: Ubuntu 24.04 VPS, one command, safe to re-run.
#   curl -fsSL https://raw.githubusercontent.com/sergei03300/Nordcool/catalog-validation-admin/deploy/staging-bootstrap.sh -o setup.sh && sudo bash setup.sh
# (docker compose exec reads stdin, so every exec below gets </dev/null; running from a file is safer than curl | bash)
#
# What it does:
#   - installs Docker, Caddy, ufw, unattended security updates;
#   - firewall: only SSH (22) from anywhere and HTTPS (443) from Cloudflare address ranges; nothing else;
#   - clones the shop into /opt/briholm, creates .env with random secrets (noindex, SITE_INDEXABLE=false);
#   - builds and starts the shop + PostgreSQL (app listens on 127.0.0.1:3000 only), loads the demo catalog;
#   - Caddy serves test.briholm.pl on 443 with its own certificate (Cloudflare SSL mode "Full").
# Visitors only reach it through Cloudflare, and every page asks for a login and password (Caddy basic auth).
# The site and admin passwords are generated here and printed once at the end (also kept in /opt/briholm/.env, root only).
set -euo pipefail

HOST="${STAGING_HOST:-test.briholm.pl}"
REPO="${REPO_URL:-https://github.com/sergei03300/Nordcool.git}"
BRANCH="${REPO_BRANCH:-catalog-validation-admin}"
DIR=/opt/briholm

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo"; exit 1; }
export DEBIAN_FRONTEND=noninteractive

echo "== 1/6 packages"
apt-get update -q
apt-get install -y -q ca-certificates curl git ufw openssl unattended-upgrades docker.io docker-compose-v2 caddy
systemctl enable --now docker

echo "== 2/6 firewall (SSH + HTTPS from Cloudflare only)"
ufw --force reset >/dev/null
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
for net in $(curl -fsSL https://www.cloudflare.com/ips-v4) $(curl -fsSL https://www.cloudflare.com/ips-v6); do
  ufw allow proto tcp from "$net" to any port 443 comment cloudflare >/dev/null
done
ufw --force enable
# Docker publishes the app on 127.0.0.1 only (docker-compose.yml), so ufw is not bypassed.

echo "== 3/6 code"
if [ -d "$DIR/.git" ]; then
  git -C "$DIR" fetch -q origin "$BRANCH" && git -C "$DIR" checkout -q "$BRANCH" && git -C "$DIR" reset -q --hard "origin/$BRANCH"
else
  git clone -q --branch "$BRANCH" "$REPO" "$DIR"
fi
cd "$DIR"

echo "== 4/6 .env"
NEW_ADMIN_PASSWORD=""
if [ ! -f .env ]; then
  NEW_ADMIN_PASSWORD="$(openssl rand -base64 18 | tr -dc 'A-Za-z0-9' | head -c 20)"
  cat > .env <<EOF
ADMIN_USER=admin
ADMIN_PASSWORD=$NEW_ADMIN_PASSWORD
ADMIN_SESSION_SECRET=$(openssl rand -hex 32)
POSTGRES_PASSWORD=$(openssl rand -hex 24)
NEXT_PUBLIC_SITE_URL=https://$HOST
NEXT_PUBLIC_SITE_NAME=Briholm
SITE_INDEXABLE=false
APP_PORT=3000
EOF
  chmod 600 .env
fi

echo "== 5/6 build and start (takes a few minutes)"
docker compose up -d --build </dev/null
for i in $(seq 1 60); do
  docker compose exec -T app wget -qO- http://127.0.0.1:3000/api/health </dev/null >/dev/null 2>&1 && break
  sleep 5
done
if [ ! -f .catalog-loaded ]; then
  docker compose exec -T app npm run -s catalog:import </dev/null
  docker compose exec -T app npm run -s demo:enrich </dev/null
  touch .catalog-loaded
fi

echo "== 6/6 Caddy for $HOST (login + password for the whole site)"
NEW_PREVIEW_PASSWORD=""
if [ ! -f "$DIR/.preview-password" ]; then
  NEW_PREVIEW_PASSWORD="$(openssl rand -base64 18 | tr -dc 'A-Za-z0-9' | head -c 16)"
  printf '%s\n' "$NEW_PREVIEW_PASSWORD" > "$DIR/.preview-password"
  chmod 600 "$DIR/.preview-password"
fi
PREVIEW_HASH="$(caddy hash-password --plaintext "$(cat "$DIR/.preview-password")")"
cat > /etc/caddy/Caddyfile <<EOF
# Only reachable through Cloudflare (firewall). Every page asks for a login (browser prompt);
# the admin has its own password on top. Pages also send noindex (SITE_INDEXABLE=false).
https://$HOST {
  tls internal
  encode zstd gzip
  header X-Robots-Tag "noindex, nofollow"
  basicauth {
    briholm $PREVIEW_HASH
  }
  reverse_proxy 127.0.0.1:3000
}
EOF
systemctl enable caddy >/dev/null
systemctl restart caddy

echo
echo "================ DONE ================"
echo "Shop:  https://$HOST"
echo "Site login:  briholm   password: $(cat "$DIR/.preview-password")   (asked by the browser before any page)"
echo "Admin:       https://$HOST/admin   user: admin   password: $(grep '^ADMIN_PASSWORD=' "$DIR/.env" | cut -d= -f2-)"
echo "Write both passwords down. Show them again any time: sudo bash $DIR/deploy/staging-bootstrap.sh"
echo "Server IPv4: $(curl -fsS4 https://ifconfig.co 2>/dev/null || hostname -I | awk '{print $1}')"
echo "======================================"
