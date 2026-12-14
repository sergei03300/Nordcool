# Briholm shop: one image with the app and the catalog tools (import, migrations).
# Build: docker build -t briholm .   Run: see docker-compose.yml and docs/DEPLOY.md
FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# Values that end up in pre-rendered pages (canonical links, legal pages, contacts, robots).
# docker-compose passes them from .env; change them = rebuild the image (docker compose up -d --build).
ARG NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_SITE_NAME NEXT_PUBLIC_PLAUSIBLE_SRC NEXT_PUBLIC_PLAUSIBLE_DOMAIN GOOGLE_SITE_VERIFICATION BING_SITE_VERIFICATION SITE_INDEXABLE COMPANY_NAME COMPANY_ADDRESS COMPANY_NIP COMPANY_REGON COMPANY_REGISTER COMPANY_EMAIL COMPANY_PHONE COMPANY_RETURN_ADDRESS COMPANY_BANK_ACCOUNT COMPANY_BANK_NAME
# The build does not touch the database; a placeholder URL only satisfies the config check.
RUN DATABASE_URL=postgres://build:build@127.0.0.1:1/build NEXT_TELEMETRY_DISABLED=1 npm run build

ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 UPLOAD_DIR=/app/uploads
# The catalog import writes its report to docs/ and data/.
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads /app/.next /app/docs /app/data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
# Apply database migrations, add missing entries of the default catalog tree, then start the shop.
CMD ["sh", "-c", "node_modules/.bin/drizzle-kit migrate && node_modules/.bin/tsx scripts/sync-tree.ts && exec node_modules/.bin/next start -p ${PORT}"]
