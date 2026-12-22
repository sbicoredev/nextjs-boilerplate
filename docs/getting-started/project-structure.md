# Project structure

Product code is organized by **feature**, and infrastructure is organized by
**layer**. Routing files stay thin, and the real behavior lives in `features/`
and `server/`.

```
src/
  app/                    Routing only: pages, layouts, route handlers
    (site)/               public marketing pages
    (auth)/               sign-in, sign-up, verify, forgot/reset password
    (dashboard)/          authenticated area (theme cookie, session check)
    api/                  better-auth handler, /api/avatars, /api/health
    sitemap.ts robots.ts manifest.ts global-error.tsx not-found.tsx global-not-found.tsx
  features/               one folder per feature
    auth/ settings/ notification/ admin/ theme/
    site-layout/ dashboard-layout/    app chrome (header, footer, sidebar)
  server/                 server-only infrastructure
    actions/              next-safe-action client hierarchy and middleware
    auth/                 better-auth instance, exposed endpoints, session helpers, guards
    db/                   Drizzle client and schema aggregator
    rate-limit/           Upstash limiters, fail mode, better-auth storage adapter
    email/                nodemailer transport and react-email templates
    storage/              S3 client and picture processing
    get-ip.ts resolve-client-ip.ts
  shared/                 code used by more than one feature
    components/           shadcn/ui primitives (ui/) and shared components
    contexts/ domain/ hooks/ lib/ utils/ constants/
    env/                  validated environment variables
  configs/                site, dashboard navigation and auth configuration
  styles/                 Tailwind entry, fonts, theme presets
  instrumentation.ts      boot hook and request error reporting
  proxy.ts                Next.js proxy: rate limit and optimistic auth redirect
migrations/               generated Drizzle SQL migrations
e2e/                      Playwright specs
scripts/                  seed.ts, start-standalone.sh, repository-level tests
docs/                     this documentation
```

## Route groups

Each group under `src/app` renders its own `<html>` and `<body>`. The root
layout (`src/app/layout.tsx`) renders only `<Providers>`, and it reads no
cookies or headers on purpose, so public pages can still be rendered
statically. `src/app/global-not-found.tsx` returns a complete document for URLs
that match no route. See [Frontend](../architecture/frontend.md).

## Anatomy of a feature

Feature folders share one layout. `src/features/notification` is the complete
reference:

```
features/<name>/
  server/
    db-schema.ts        Drizzle tables (re-exported by src/server/db/schema.ts)
    repository.ts       queries; every function takes the owner id explicitly
    <name>-service.ts   business logic; calls the repository
  schemas.ts            Zod input schemas (never contain a userId)
  actions/<name>-action.ts   next-safe-action actions
  hooks/                TanStack Query hooks that call the actions
  components/           UI
  types.ts              shared types
  index.ts              client-safe public API of the feature
  server.ts             server-only public API of the feature
```

A feature has only what it needs. `theme` has no database table, `auth` leaves
most of its logic to better-auth, `auth` and `settings` have no `server.ts`
because nothing outside them calls their services, and the two layout features
are only components. The
[Adding a feature](../guides/adding-a-feature.md) guide walks through each
step.

## Import rules

The direction is `app -> features -> server -> shared`, checked by
`pnpm deps:check`. See
[Code conventions](../contributing/code-conventions.md#dependency-rules).

- **Path aliases.** `~/components/*`, `~/constants/*`, `~/contexts/*`, `~/env/*`,
  `~/hooks/*`, `~/lib/*` and `~/utils/*` point into `src/shared/`. Everything
  else uses `~/*`, which points at `src/`. They're defined in `tsconfig.json`,
  and Vitest repeats them in `vitest.config.mts`, so change both together.
- **Feature barrels are client-safe.** `features/<name>/index.ts` exports only
  what client code may import. Server code imports from
  `~/features/<name>/server` (a `server.ts` next to the barrel), never from the
  files inside `server/`, so it never ends up in a client
  bundle.
- **`server-only`.** Modules that must never reach the browser start with
  `import "server-only"`. Vitest swaps it for a stub (`vitest.server-only.ts`),
  so you can still unit test those modules.
- **Keep `app/` thin.** Pages fetch through a feature's service, check access
  with a guard and render feature components.

## Where does new code go?

| You are adding...                         | Put it in                                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| A user-facing capability with data and UI | a new folder in `src/features/`                                                                                           |
| A page                                    | `src/app/...`, calling into the feature                                                                                   |
| A header, sidebar or other app chrome     | `src/features/site-layout` or `dashboard-layout`                                                                          |
| A sidebar entry                           | `src/configs/dashboard-config.ts`                                                                                         |
| A UI primitive                            | `pnpm ui:add <name>` (lands in `src/shared/components/ui/`)                                                               |
| A helper used by several features         | `src/shared/utils/` or `src/shared/lib/`                                                                                  |
| An environment variable                   | `src/shared/env/server.ts` or `client.ts`, plus `.env.example` and [the reference](../reference/environment-variables.md) |
| An email                                  | `src/server/email/templates/`                                                                                             |
| A cross-cutting server concern            | `src/server/`                                                                                                             |
