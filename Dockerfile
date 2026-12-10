# Nordcool shop: one image with the app and the catalog tools (import, migrations).
# Build: docker build -t nordcool .   Run: see docker-compose.yml and docs/DEPLOY.md
FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# The build does not touch the database; a placeholder URL only satisfies the config check.
RUN DATABASE_URL=postgres://build:build@127.0.0.1:1/build NEXT_TELEMETRY_DISABLED=1 npm run build

ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 UPLOAD_DIR=/app/uploads
# The catalog import writes its report to docs/ and data/.
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads /app/.next /app/docs /app/data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
# Apply database migrations, then start the shop.
CMD ["sh", "-c", "node_modules/.bin/drizzle-kit migrate && exec node_modules/.bin/next start -p ${PORT}"]
