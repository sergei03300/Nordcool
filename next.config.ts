import type { NextConfig } from "next";
import { analyticsOrigin } from "./src/lib/analytics";

const ANALYTICS = analyticsOrigin();

// Crawlers that get <head> metadata before the page streams (instead of meta tags appended to <body>).
// Next's default list + Googlebot (its first pass reads raw HTML) + AI search/answer bots, which don't run JavaScript.
const HTML_LIMITED_BOTS =
  /[\w-]-Google|Google-[\w-]|Googlebot|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai|PerplexityBot|Perplexity-User|CCBot|Amazonbot|meta-externalagent|Bytespider|cohere-ai|MistralAI-User|YouBot|SeznamBot|Petalbot/i;

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
  // Content Security Policy: only our own scripts and connections; inline scripts/styles are needed by Next.js streaming
  // (a nonce would make every page dynamic). Product photos may come from https URLs (added by link in the admin).
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${ANALYTICS ? ` ${ANALYTICS}` : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self'",
      `connect-src 'self'${ANALYTICS ? ` ${ANALYTICS}` : ""}`,
      "frame-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
  // HSTS only once the shop runs on its HTTPS domain.
  ...((process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://")
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  htmlLimitedBots: HTML_LIMITED_BOTS,
  poweredByHeader: false,
  // Addresses of the old category catalog (before the brand tree, 2026-12-14). /<locale>/models/<id> is
  // redirected to its model page by src/app/(shop)/[locale]/models/[id]/route.ts.
  async redirects() {
    return [
      { source: "/:locale(pl|ru)/c", destination: "/:locale/catalog", statusCode: 301 },
      { source: "/:locale(pl|ru)/c/:slug*", destination: "/:locale/catalog", statusCode: 301 },
      { source: "/:locale(pl|ru)/models", destination: "/:locale/catalog", statusCode: 301 },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Product photos are uploaded one file per request (max 10 MB, see src/lib/media.ts).
    serverActions: { bodySizeLimit: "12mb" },
    proxyClientMaxBodySize: "12mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
