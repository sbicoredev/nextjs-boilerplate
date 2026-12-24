import { clientEnv } from "~/env/client";

// =============================================================================
// TEMPLATE SETTINGS: replace these before you ship.
// The full checklist is in docs/getting-started/customizing.md.
// =============================================================================

const launchYear = 2026;
const currentYear = new Date().getFullYear();

/** `https://x.com/someone` -> `someone` (what `twitter:creator` expects). */
const handleFromUrl = (url: string) =>
  new URL(url).pathname.replace(/^\/|\/$/gu, "");

export const siteConfig = {
  // `??` fallbacks only matter when env validation is skipped (docker build).
  name: clientEnv.NEXT_PUBLIC_APP_NAME ?? "Startline",
  url: clientEnv.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  locale: "en-US",
  /** BCP 47 tag used for <html lang>. */
  language: "en",
  description:
    "Open-source Next.js 16 starter kit with email and OAuth sign-in, Postgres, Drizzle, rate limiting, an admin dashboard, tests and Docker.",
  keywords: [
    "Next.js starter kit",
    "Next.js boilerplate",
    "better-auth",
    "Drizzle ORM",
    "shadcn/ui",
  ],
  /**
   * Computed when the module loads, so on statically rendered pages the end
   * year is the year of the last build.
   */
  copyrightYears:
    currentYear === launchYear
      ? String(currentYear)
      : `${launchYear}-${currentYear}`,
  /** Credited in the footer, page metadata and the header link. */
  author: {
    name: "Sajid",
    github: "https://github.com/sbicoredev",
    gmail: "sbicoredev@gmail.com",
    linkedin: "https://linkedin.com/in/sbicoredev",
    x: "https://x.com/sbicoredev",
  },
  /** Handle of the PRODUCT's account (without "@"). Empty = omit twitter:site. */
  social: { x: "" as string },
  /**
   * Links shown in the sign-in / sign-up consent line. Empty = shown as plain
   * text, not as dead links. Point these at your real pages.
   */
  legal: { terms: "" as string, privacy: "" as string },
  githubRepo: "https://github.com/sbicoredev/nextjs-boilerplate",
} as const;

export const authorXHandle = handleFromUrl(siteConfig.author.x);
