import type { NextConfig } from "next";

import "./src/shared/env/server";
import "./src/shared/env/client";

const isDev = process.env.NODE_ENV === "development";

/**
 * Content-Security-Policy without nonces, per
 * https://nextjs.org/docs/app/guides/content-security-policy ("Without
 * Nonces"). A nonce-based policy would force every page to render
 * dynamically and turn off static optimization, which this template
 * deliberately keeps for its public pages.
 *
 * Tighten per project: drop 'unsafe-inline' for scripts by moving to nonces
 * (see the guide) or the experimental SRI mode, and list any third-party
 * origins (analytics, fonts) in the relevant directive. Uploaded avatars are
 * served by this app, so they need nothing extra.
 * `img-src https:` is needed because a user's profile image is an arbitrary
 * https URL (e.g. Google/GitHub avatars).
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  experimental: {
    agentUpgrade: false,
    // Lets src/app/global-not-found.tsx render the 404 for unmatched URLs with
    // its own <html>/<body> (the root layout has none; see that file).
    globalNotFound: true,
    // Room for a 2 MB avatar plus multipart overhead (default is 1 MB).
    serverActions: { bodySizeLimit: "3mb" },
  },
  agentRules: false,
  output: "standalone",
  poweredByHeader: false,
  compress: true,
  reactStrictMode: true,
  images: { formats: ["image/avif", "image/webp"] },
  transpilePackages: ["@t3-oss/env-nextjs", "@t3-oss/env-core"],
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=()",
        },
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ],
    },
  ],
};

export default config;
