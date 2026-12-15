# Chat assistant (Mastra). Built and run by docker-compose.yml (profile "assistant"); see agent/README.md.
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
ENV MASTRA_TELEMETRY_DISABLED=1
RUN npx mastra build

FROM node:22-alpine
WORKDIR /app
COPY --from=build /src/.mastra/output ./
ENV NODE_ENV=production MASTRA_TELEMETRY_DISABLED=1 PORT=4111 MASTRA_HOST=0.0.0.0
USER node
EXPOSE 4111
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:4111/shop/health || exit 1
CMD ["node", "index.mjs"]
