import { describe, expect, it } from "vitest";

import { config } from "./proxy";

const [entry] = config.matcher;
if (!entry) {
  throw new Error("proxy matcher is empty");
}

/**
 * Next compiles `source` with path-to-regexp; for this pattern (`/(` custom
 * regex `)`) that is the same as anchoring the string as a RegExp.
 */
const matcher = new RegExp(`^${entry.source}$`, "u");
const runsProxy = (path: string) => matcher.test(path);

describe("proxy matcher: pages go through the proxy", () => {
  it.each([
    "/",
    "/signin",
    "/signup",
    "/dashboard",
    "/dashboard/users",
    "/dashboard/settings/notifications",
    // Prefix look-alikes must NOT be excluded by `api`, `assets`, `icon`, ...
    "/apikeys",
    "/apiary",
    "/assets-report",
    "/iconography",
    "/authors",
    "/dashboard-foo",
  ])("%s", (path) => {
    expect(runsProxy(path)).toBe(true);
  });
});

describe("proxy matcher: these never burn rate-limit budget", () => {
  it.each([
    "/api",
    "/api/health",
    "/api/auth/get-session",
    "/_next/static/chunks/main.js",
    "/_next/image",
    "/assets/placeholder.svg",
    "/.well-known/security.txt",
    // Public files, which the old pattern forgot (it only knew `icon*`).
    "/favicon.ico",
    "/logo.svg",
    "/opengraph-image.png",
    "/apple-icon.png",
    "/icon-192.png",
    "/robots.txt",
    "/sitemap.xml",
    "/manifest.webmanifest",
  ])("%s", (path) => {
    expect(runsProxy(path)).toBe(false);
  });

  it("every file in public/ is excluded", async () => {
    const { readdirSync, statSync } = await import("node:fs");
    const files = readdirSync("public").filter((f) =>
      statSync(`public/${f}`).isFile()
    );
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(runsProxy(`/${file}`), `/${file}`).toBe(false);
    }
  });

  it("keeps skipping prefetches and Server Actions", () => {
    const keys = entry.missing.map((m) => m.key);
    expect(keys).toEqual(
      expect.arrayContaining(["next-router-prefetch", "next-action"])
    );
  });
});
