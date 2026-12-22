# Configuration files

What each file in the repository root and in `src/configs` does.

## Application configuration (`src/configs`)

| File                  | Purpose                                                                                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site-config.ts`      | Name, URL, locale, description, copyright years, author, social links and repository URL. Name and URL come from `NEXT_PUBLIC_APP_NAME` and `NEXT_PUBLIC_APP_URL` |
| `dashboard-config.ts` | Sidebar navigation (`dashboardNav`): links, groups and `adminOnly` flags                                                                                          |
| `auth-config.ts`      | Sign-up switch, email and password settings, OTP limits, enabled OAuth providers (server-only)                                                                    |

Edit `site-config.ts` when you rebrand the template. It still has the original
author's name and links.

## Next.js

**`next.config.ts`**

- Imports the env modules, so `next build` validates the configuration.
- `output: "standalone"` for the minimal Docker runtime.
- `poweredByHeader: false`, `compress: true`, `reactStrictMode: true`.
- `images.formats`: AVIF and WebP.
- `experimental.globalNotFound`: enables `src/app/global-not-found.tsx`.
- `experimental.serverActions.bodySizeLimit`: 3 MB, so a 2 MB picture fits. Keep
  it above `AVATAR_MAX_BYTES` (`src/shared/constants/limits.ts`).
- `transpilePackages`: `@t3-oss/env-nextjs` and `@t3-oss/env-core`.
- Security headers on every route, including the static
  Content-Security-Policy. See [Security](../operations/security.md).

**`src/proxy.ts`**: the request proxy (rate limit and optimistic redirect). See
[Routes](routes.md#proxy-behavior-srcproxyts).

**`src/instrumentation.ts`**: `register()` verifies the mailer at boot, and
`onRequestError` forwards uncaught errors to `reportError`.

## TypeScript (`tsconfig.json`)

- Target ES2022, `moduleResolution: bundler`, `isolatedModules`.
- Very strict: `strict` (which already includes `strictNullChecks`,
  `noImplicitAny`, `useUnknownInCatchVariables`, ...), `noUncheckedIndexedAccess`,
  `noImplicitReturns`, `noUnusedLocals`, `noUnusedParameters`,
  `noFallthroughCasesInSwitch`, `noImplicitOverride`.
- There is no JavaScript in the repo, so `checkJs` is off. `allowJs` stays on
  because `next build` requires it and rewrites `tsconfig.json` (dropping its
  comments) when it is missing.
- Path aliases, which Vitest repeats: `~/components/*`, `~/constants/*`,
  `~/contexts/*`, `~/env/*`, `~/hooks/*`, `~/lib/*`, `~/utils/*` (all under
  `src/shared/`) and `~/*` (under `src/`).

`types.d.ts` declares one global helper type, `Nullish`.

## Lint and format

**`biome.json`** extends Ultracite's `core`, `react` and `next` presets.

- 2 spaces, line width 80, LF.
- Tailwind class sorting is a warning with a safe auto-fix (`cn`, `clsx`, `cva`,
  `twMerge` and similar functions are recognized).
- Import order: Node and URL imports, packages, `~/` aliases, then relative paths,
  with a blank line between the groups.
- Barrel files, namespace imports and cognitive complexity are warnings. The
  existing barrels carry a `biome-ignore` comment with the reason.
- `e2e/` and `scripts/` relax `useTopLevelRegex` and `noAwaitInLoops`.
- Ignored: `node_modules`, `.next`, `dist`, `build`, `public` and
  `migrations/meta`. That last entry dates from Drizzle's older migration layout.
  The current `snapshot.json` files live inside each migration folder, so it
  doesn't cover them.

**`.rev-dep.config.jsonc`** holds the architecture and unused-code rules that
`pnpm deps:check` runs. Each feature has its own entry under `moduleBoundaries`,
because rev-dep globs have no negation (`!(...)` silently matches nothing). See
[Code conventions](../contributing/code-conventions.md#dependency-rules).

**`lint-staged`** (in `package.json`) runs `ultracite fix` on staged files.
**`.husky/pre-commit`** checks the branch name and then runs `lint-staged`.

## Testing

| File                            | Purpose                                                       |
| ------------------------------- | ------------------------------------------------------------- |
| `vitest.config.mts`             | jsdom, aliases, placeholder env, coverage and its thresholds  |
| `vitest.integration.config.mts` | Real Postgres tests; loads `.env`                             |
| `vitest.setup.ts`               | jest-dom matchers and Testing Library cleanup after each test |
| `vitest.server-only.ts`         | Empty stub that replaces the `server-only` package in tests   |
| `playwright.config.ts`          | e2e projects, web server, retries, reporters                  |

## Database

| File                | Purpose                                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `drizzle.config.ts` | Schema at `src/server/db/schema.ts`, output to `migrations/`, PostgreSQL dialect, `DB_URL` from `.env`          |
| `migrations/`       | Generated SQL: one timestamped folder per migration, with `migration.sql` and `snapshot.json`. Commit all of it |

## UI tooling

| File                 | Purpose                                                                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `components.json`    | shadcn/ui: style `base-vega`, RSC on, base color `neutral`, CSS variables, Lucide icons, RTL, path aliases, CSS entry `src/styles/globals.css` |
| `postcss.config.mjs` | Tailwind CSS 4 PostCSS plugin                                                                                                                  |

## Packaging and containers

| File                  | Purpose                                                                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `Makefile`            | Shortcuts and multi-step workflows. See [Makefile](makefile.md)                                                         |
| `package.json`        | Scripts, dependencies, `engines` (Node >= 26.15, pnpm >= 12.29), `lint-staged`                                          |
| `pnpm-workspace.yaml` | Build-script allow list (`@parcel/watcher`, `@swc/core`, `esbuild`, `sharp`) and an Ultracite setting (`skills: false`) |
| `pnpm-lock.yaml`      | Lockfile; CI installs with `--frozen-lockfile`                                                                          |
| `Dockerfile`          | Multi-stage build: `deps`, `builder`, `migrator-deps`, `migrator` and `runner`                                          |
| `docker-compose.yaml` | Local infrastructure and an optional `app` profile                                                                      |
| `.dockerignore`       | Keeps tests, docs, markdown, `.env*` and CI files out of the build context                                              |
| `.env.example`        | Template for every environment variable                                                                                 |
| `.trivyignore`        | Accepted CVEs for the image scan, with reasons                                                                          |

Keep the Node version the same in `package.json` (`engines`), the `Dockerfile`
(`NODE_VERSION`) and `.github/workflows/ci.yaml` (`NODE_VERSION`), and do the same
for the pnpm version.

## GitHub (`.github/`)

| File                       | Purpose                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `workflows/ci.yaml`        | The CI/CD pipeline. See [CI/CD](../operations/ci-cd.md)                              |
| `dependabot.yml`           | Weekly updates for npm (minor and patch grouped), GitHub Actions, Docker and compose |
| `pull_request_template.md` | PR checklist                                                                         |
| `ISSUE_TEMPLATE/`          | `bug_report.yml` and `feature_request.yml`                                           |

## Repository documents

`README.md`, `CONTRIBUTING.md`, `SECURITY.md` and `LICENSE` (MIT) live in the
root. The long-form documentation is in `docs/`.
