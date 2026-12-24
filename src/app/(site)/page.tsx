import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "~/components/ui/button";
import { siteConfig } from "~/configs/site-config";
import { SiteFooter, SiteHeader } from "~/features/site-layout";
import { constructMetadata } from "~/lib/construct-metadata";

import { CopyCommands } from "./copy-commands";
import { HomeCta } from "./home-cta";

const title = `${siteConfig.name}: open-source Next.js 16 starter kit`;

export const metadata: Metadata = {
  ...constructMetadata({ title, canonicalUrl: "/" }),
  title: { absolute: title },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareSourceCode",
  name: siteConfig.name,
  description: siteConfig.description,
  url: siteConfig.url,
  codeRepository: siteConfig.githubRepo,
  programmingLanguage: "TypeScript",
  runtimePlatform: "Node.js",
  license: "https://opensource.org/license/mit",
  author: { "@type": "Person", name: siteConfig.author.name },
};

const commands = `git clone ${siteConfig.githubRepo}.git startline
cd startline
pnpm install
cp .env.example .env   # then fill in the values
pnpm docker:up
pnpm db:migrate
pnpm dev`;

const included = [
  [
    "Sign-in",
    "Email codes, password reset, Google and GitHub OAuth (better-auth)",
  ],
  [
    "Accounts",
    "Profile pictures, email change, session list, account deletion",
  ],
  ["Data", "PostgreSQL with Drizzle ORM, Zod 4 validation"],
  ["Protection", "Rate limiting with Upstash Redis, security headers"],
  ["Admin", "Dashboard with user management and notifications"],
  ["Interface", "Tailwind CSS 4 and shadcn/ui"],
  ["Quality", "Vitest, Playwright, Biome and GitHub Actions"],
  [
    "Shipping",
    "Dockerfile with image scanning, Docker Compose for local services",
  ],
] as const;

export default function HomePage() {
  return (
    <div className="dark flex min-h-screen w-full flex-col bg-background text-foreground">
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: static JSON-LD with `<` escaped
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replaceAll("<", "\\u003c"),
        }}
        type="application/ld+json"
      />
      <SiteHeader hideThemeToggle />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6">
        <section className="grid items-center gap-12 py-16 md:py-24 lg:grid-cols-2">
          <div className="min-w-0">
            <h1 className="text-5xl leading-[1.05] font-semibold tracking-tight text-balance whitespace-normal md:text-6xl">
              Start your Next.js app past the setup
            </h1>
            <p className="mt-6 max-w-lg text-lg text-muted-foreground">
              {siteConfig.name} is an open-source Next.js 16 starter with
              sign-in, a database, an admin dashboard, tests and Docker already
              wired together.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <HomeCta />
              <Button
                className="h-11 px-5"
                nativeButton={false}
                render={
                  <Link
                    href={siteConfig.githubRepo}
                    rel="noreferrer"
                    target="_blank"
                  />
                }
                variant="outline"
              >
                View on GitHub
              </Button>
            </div>
          </div>
          <div className="min-w-0 rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-2">
              <h2 className="text-sm font-medium">Run it locally</h2>
              <CopyCommands commands={commands} />
            </div>
            <pre className="p-4 font-mono text-sm leading-7 break-words whitespace-pre-wrap text-primary">
              <code>{commands}</code>
            </pre>
          </div>
        </section>
        <section className="border-t border-border py-16">
          <h2 className="text-3xl font-semibold tracking-tight">
            What’s included
          </h2>
          <dl className="mt-8">
            {included.map(([name, detail]) => (
              <div
                className="grid gap-1 border-b border-border py-4 sm:grid-cols-[12rem_1fr]"
                key={name}
              >
                <dt className="font-mono text-primary">{name}</dt>
                <dd className="text-muted-foreground">{detail}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
