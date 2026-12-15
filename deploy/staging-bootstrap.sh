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
# Demo catalog: loaded on the first run and again when CATALOG_VERSION changes (the demo data changed shape).
CATALOG_VERSION="2026-12-14-brand-tree"
if [ "$(cat .catalog-loaded 2>/dev/null)" != "$CATALOG_VERSION" ]; then
  docker compose exec -T app npm run -s catalog:import </dev/null
  docker compose exec -T app npm run -s demo:enrich </dev/null
  printf '%s\n' "$CATALOG_VERSION" > .catalog-loaded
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

echo "== extras: automatic security updates, daily database backup, update command"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CFG'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CFG
mkdir -p /var/backups/briholm && chmod 700 /var/backups/briholm
cat > /etc/cron.daily/briholm-backup <<CRON
#!/bin/sh
# Daily PostgreSQL dump + weekly photos archive, kept 14 days. Restore: see docs/DEPLOY.md (Backups).
set -e
cd $DIR
docker compose exec -T db pg_dump -U parts -d parts_shop </dev/null | gzip > /var/backups/briholm/db-\$(date +%F).sql.gz
if [ "\$(date +%u)" = 7 ]; then
  docker run --rm -v briholm_uploads:/u:ro -v /var/backups/briholm:/b alpine tar czf /b/uploads-\$(date +%F).tgz -C /u .
fi
find /var/backups/briholm -type f -mtime +14 -delete
CRON
chmod 755 /etc/cron.daily/briholm-backup
/etc/cron.daily/briholm-backup && echo "first backup: $(ls /var/backups/briholm | tail -1)"
cat > /usr/local/bin/briholm-update <<UPD
#!/bin/sh
# Update the preview to the latest code of the branch and rebuild (passwords and data are kept).
set -e
git -C $DIR fetch -q origin $BRANCH && git -C $DIR reset -q --hard origin/$BRANCH
exec bash $DIR/deploy/staging-bootstrap.sh
UPD
chmod 755 /usr/local/bin/briholm-update

# Chat assistant on/off. The model key is typed here on the server (never sent in a chat) and kept in
# assistant.env, which only the assistant container reads.
cat > /usr/local/bin/briholm-assistant <<'AST'
#!/bin/sh
# Usage: sudo briholm-assistant on     (asks for the Anthropic API key the first time)
#        sudo briholm-assistant key    (replace the key)
#        sudo briholm-assistant off | status | test | logs
# The key can also come on stdin (deploy/enable-assistant.ps1 sends it over SSH).
set -e
cd /opt/briholm
setkey() {
  printf 'Anthropic API key (sk-ant-..., input is hidden): '
  if [ -t 0 ]; then stty -echo; read KEY; stty echo; echo; else read KEY; fi
  KEY=$(printf '%s' "$KEY" | tr -d '[:space:]')
  case "$KEY" in sk-ant-*) ;; *) echo "That does not look like an Anthropic key (sk-ant-...)."; exit 1 ;; esac
  umask 077
  grep -v '^ANTHROPIC_API_KEY=' assistant.env 2>/dev/null > assistant.env.new || true
  printf 'ANTHROPIC_API_KEY=%s\n' "$KEY" >> assistant.env.new
  grep -q '^AGENT_MODEL=' assistant.env.new || printf 'AGENT_MODEL=anthropic/claude-sonnet-5-5\n' >> assistant.env.new
  mv assistant.env.new assistant.env
}
profile() { grep -v '^COMPOSE_PROFILES=' .env > .env.new; [ -n "$1" ] && printf 'COMPOSE_PROFILES=%s\n' "$1" >> .env.new; cat .env.new > .env; rm .env.new; }
case "$1" in
  on)
    # A key on stdin (from enable-assistant.ps1) always replaces the saved one.
    if [ ! -t 0 ] || ! grep -q '^ANTHROPIC_API_KEY=' assistant.env 2>/dev/null; then setkey; fi
    # Shared secret between the shop and the assistant; the shop shows the chat only while it is set.
    sed -i '/^#AGENT_SECRET=/d' .env
    grep -q '^AGENT_SECRET=' .env || printf 'AGENT_SECRET=%s\n' "$(openssl rand -hex 32)" >> .env
    profile assistant
    docker compose up -d --build </dev/null
    echo "Assistant is on: the chat button appears on the site."
    ;;
  key) setkey; docker compose up -d --force-recreate assistant </dev/null; echo "Key replaced." ;;
  off)
    profile ""
    docker compose stop assistant </dev/null || true
    docker compose rm -f assistant </dev/null || true
    # The chat button hides when the shop has no AGENT_SECRET.
    sed -i '/^AGENT_SECRET=/d' .env
    docker compose up -d </dev/null
    echo "Assistant is off."
    ;;
  status) docker compose ps assistant </dev/null; docker compose exec -T app wget -qO- http://127.0.0.1:3000/api/chat </dev/null; echo ;;
  logs) docker compose logs --tail 100 assistant </dev/null ;;
  test)
    # One real chat message from inside the shop container (as a guest), to check the whole chain and the key.
    for i in $(seq 1 30); do
      docker compose exec -T app wget -qO- http://127.0.0.1:3000/api/chat </dev/null 2>/dev/null | grep -q '"enabled":true' && break
      sleep 3
    done
    OUT=$(docker compose exec -T app wget -qO- --header 'content-type: application/json' --header 'origin: http://127.0.0.1:3000' \
      --post-data '{"message":"Dzień dobry! Jakie macie metody dostawy?","locale":"pl"}' http://127.0.0.1:3000/api/chat </dev/null 2>&1) || true
    if printf '%s' "$OUT" | grep -q '"text":"[^"]'; then echo "TEST OK. Assistant answered:"; printf '%s\n' "$OUT" | cut -c1-600
    else echo "TEST FAILED: $OUT"; docker compose logs --tail 30 assistant </dev/null; exit 1; fi
    ;;
  *) echo "Usage: sudo briholm-assistant on|key|off|status|test|logs"; exit 1 ;;
esac
AST
chmod 755 /usr/local/bin/briholm-assistant

echo
echo "================ DONE ================"
echo "Shop:  https://$HOST"
echo "Site login:  briholm   password: $(cat "$DIR/.preview-password")   (asked by the browser before any page)"
echo "Admin:       https://$HOST/admin   user: admin   password: $(grep '^ADMIN_PASSWORD=' "$DIR/.env" | cut -d= -f2-)"
echo "Write both passwords down. Update the site later (also shows the passwords): sudo briholm-update"
echo "Server IPv4: $(curl -fsS4 https://ifconfig.co 2>/dev/null || hostname -I | awk '{print $1}')"
echo "======================================"
