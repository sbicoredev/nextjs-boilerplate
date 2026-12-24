# Startline

[![CI](https://github.com/sbicoredev/nextjs-boilerplate/actions/workflows/ci.yaml/badge.svg)](https://github.com/sbicoredev/nextjs-boilerplate/actions/workflows/ci.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-26.15.0-brightgreen.svg)](https://nodejs.org)

A Next.js 16 starter with the boring parts already done: sign-in with email
codes and OAuth, a Postgres database, rate limiting, an admin dashboard, tests
and a Docker setup. It's built on better-auth, Drizzle ORM, next-safe-action,
Tailwind CSS 4, shadcn/ui, Vitest and Playwright.

![Startline home page with setup commands](docs/images/home.png)

## Documentation

Run `make help` to see the developer shortcuts (details in the
[Makefile reference](docs/reference/makefile.md)). The full documentation lives
in [`docs/`](docs/README.md):
[getting started](docs/getting-started/installation.md),
[customizing the template](docs/getting-started/customizing.md),
[architecture](docs/architecture/overview.md),
[guides](docs/guides/adding-a-feature.md),
[reference](docs/reference/environment-variables.md),
[operations](docs/operations/deployment.md) and
[contributing](docs/contributing/development-workflow.md). The sections below
are a short version of the same material.

## Tech Stack

| Layer          | Technology                                     |
| -------------- | ---------------------------------------------- |
| Framework      | Next.js 16 (App Router, RSC)                   |
| Language       | TypeScript 7 (strict)                          |
| Auth           | better-auth (email + OTP, Google/GitHub OAuth) |
| Database       | PostgreSQL + Drizzle ORM                       |
| Validation     | Zod 4                                          |
| Server Actions | next-safe-action (middleware chain)            |
| Styling        | Tailwind CSS 4 + shadcn/ui                     |
| State          | TanStack Query (+ Zustand for UI preferences)  |
| Rate Limiting  | Upstash Redis                                  |
| Email          | Nodemailer + react-email                       |
| Lint           | Biome + Ultracite                              |
| Testing        | Vitest + Testing Library, Playwright (e2e)     |
| Dev Infra      | Docker Compose (PG 18, Valkey, Mailpit, S3)    |

You need **Node >= 26.15** and **pnpm >= 12.29** (see `engines` in
`package.json`).

## Features

- **Authentication.** Email and password with an emailed one-time code (OTP) to
  verify the address, password reset, a device list where you can revoke
  sessions, and "remember me".
- **OAuth.** Google and GitHub. A provider switches on as soon as both its
  client id and secret are set, and there's nothing else to enable. See
  [OAuth providers](#oauth-providers).
- **Account settings.** Change your name, upload or remove a profile picture
  (stored in any S3-compatible service), change your password, **change your
  email** (a code goes to the current address first, then another to the new
  one) and **delete your account** (with your password, or with a recently
  signed-in session).
- **Notifications.** Stored in Postgres per user, with a bell menu, a full-page
  list (mark as read, dismiss, action buttons) and per-user delivery
  preferences. New accounts get a welcome notification. This feature is also
  the worked example for [adding your own](#adding-a-new-feature).
- **Admin.** `/dashboard/users` (search, change role, ban and unban, revoke
  sessions, delete users) and `/dashboard/permissions` (a role and permission
  matrix). Both are hidden from non-admins in the navigation and return a 404 to
  them, and every admin action is checked again on the server.
- **Security defaults.** Rate limiting (proxy, server actions and
  better-auth), only the auth endpoints the browser needs are exposed, session
  tokens never reach page scripts, a static CSP and security headers, safe
  redirects, no secrets or personal data in logs, and a seed script that
  refuses to run in production.
- **Error reporting hook.** One `reportError` function
  (`src/shared/lib/error-reporter.ts`) is used by the error boundaries, the
  server actions and `instrumentation.ts`. Plug your error tracker in there.
- **Ops.** `/api/health` (checks the database), a standalone Docker image with
  a separate migrator target, CI, Dependabot and issue and PR templates.

## Quick Start

```bash
cp .env.example .env        # then set BETTER_AUTH_SECRET: openssl rand -base64 32
pnpm docker:up              # postgres, valkey (+ REST shim), mailpit, S3 storage
pnpm install
pnpm db:migrate             # apply migrations/
pnpm db:seed                # admin@example.com + a random password (printed once) + demo notifications
pnpm dev                    # http://localhost:3000
```

Mail sent in development lands in Mailpit at http://localhost:8025.

`db:seed` writes straight to the database (`DB_URL`), so no server has to be
running. See `scripts/seed.ts`. Because it creates an admin account, it refuses
to run with `NODE_ENV=production` unless `SEED_ALLOW_PRODUCTION=true`.

To run the whole stack in Docker instead of `pnpm dev`, see [Docker](#docker).

## Scripts

| Command                          | Description                                                |
| -------------------------------- | ---------------------------------------------------------- |
| `pnpm dev`                       | Dev server (Turbopack)                                     |
| `pnpm build`                     | Production build (standalone output)                       |
| `pnpm start`                     | Serve the standalone build (`scripts/start-standalone.sh`) |
| `pnpm lint`                      | Lint check (Biome via Ultracite)                           |
| `pnpm lint:fix`                  | Auto-fix lint                                              |
| `pnpm typecheck`                 | `tsc --noEmit`                                             |
| `pnpm deps:check`                | Architecture and unused-code rules (rev-dep)               |
| `pnpm test`                      | Vitest run                                                 |
| `pnpm test:watch`                | Vitest watch                                               |
| `pnpm test:coverage`             | Vitest + coverage                                          |
| `pnpm test:integration`          | Vitest against a real Postgres (after `pnpm db:migrate`)   |
| `pnpm test:e2e`                  | Playwright (needs a build, Postgres, Mailpit and S3)       |
| `pnpm db:generate`               | Generate a migration from schema changes                   |
| `pnpm db:migrate`                | Apply migrations                                           |
| `pnpm db:push`                   | Push schema without a migration (throwaway dev DBs only)   |
| `pnpm db:studio`                 | Drizzle Studio                                             |
| `pnpm db:seed`                   | Seed admin user + demo notifications                       |
| `pnpm docker:up` / `docker:down` | Start/stop the compose services                            |
| `pnpm docker:build`              | Build the app image                                        |
| `pnpm docker:run`                | Run the app image with `.env`                              |
| `pnpm ui:add`                    | Add a shadcn/ui component                                  |

## Environment variables

Copy `.env.example` to `.env`. Every variable has a comment there. The app
checks them at boot in `src/shared/env/server.ts` and
`src/shared/env/client.ts` (t3-env + Zod), so a missing or malformed value
stops it right away with a readable error. Empty strings count as unset.

| Variable                                                  | Required               | Default                            | Purpose                                                                                                                                                          |
| --------------------------------------------------------- | ---------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                                | no                     | `development`                      | `development` / `test` / `production`                                                                                                                            |
| `NEXT_PUBLIC_APP_URL`                                     | yes                    | -                                  | Public URL. Set at **build time**, see [build args](#next_public_-build-args)                                                                                    |
| `NEXT_PUBLIC_APP_NAME`                                    | yes                    | -                                  | App name. Set at **build time**                                                                                                                                  |
| `DB_URL`                                                  | yes                    | -                                  | Postgres connection string                                                                                                                                       |
| `BETTER_AUTH_URL`                                         | yes                    | -                                  | Public base URL of the app (also used to build OAuth redirect URIs)                                                                                              |
| `BETTER_AUTH_SECRET`                                      | yes                    | -                                  | Signing secret: `openssl rand -base64 32`                                                                                                                        |
| `AUTH_OTP_EXPIRES`                                        | no                     | `300`                              | Seconds an OTP stays valid                                                                                                                                       |
| `AUTH_OTP_ALLOWED_ATTEMPT`                                | no                     | `3`                                | Wrong guesses before an OTP is invalidated                                                                                                                       |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`               | no                     | -                                  | Turns on Google sign-in (set both or neither)                                                                                                                    |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`               | no                     | -                                  | Turns on GitHub sign-in (set both or neither)                                                                                                                    |
| `SMTP_SERVER_HOST` / `_PORT` / `_USERNAME` / `_PASSWORD`  | yes                    | -                                  | SMTP server                                                                                                                                                      |
| `SMTP_SERVER_TLS`                                         | no                     | `auto`                             | `auto` \| `implicit` (465) \| `starttls` (587, upgrade required) \| `none` (dev catchers only). `auto` = implicit on 465, STARTTLS in production, none otherwise |
| `EMAIL_FROM`                                              | yes                    | -                                  | From address, e.g. `Startline <no-reply@startline.example>`                                                                                                      |
| `S3_BUCKET` / `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | no                     | -                                  | Turns on profile picture uploads (set all three or none)                                                                                                         |
| `S3_ENDPOINT` / `S3_REGION`                               | no                     | - / `us-east-1`                    | Leave the endpoint empty for AWS S3                                                                                                                              |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN`                       | if rate limiting is on | -                                  | Upstash REST endpoint                                                                                                                                            |
| `RATE_LIMIT_ENABLED`                                      | no                     | `true` in production, else `false` | Master switch for all rate limiting                                                                                                                              |
| `RATE_LIMIT_TTL` / `RATE_LIMIT_MAX`                       | no                     | `60` / `300`                       | General limit: window (s) / requests per window                                                                                                                  |
| `AUTH_RATE_LIMIT_TTL` / `AUTH_RATE_LIMIT_MAX`             | no                     | `60` / `10`                        | Stricter limit for auth actions and `/api/auth/*`                                                                                                                |
| `USER_RATE_LIMIT_TTL` / `USER_RATE_LIMIT_MAX`             | no                     | `60` / `60`                        | Per-user, per-action limit for authenticated actions                                                                                                             |
| `CLIENT_IP_HEADER`                                        | no                     | `x-forwarded-for`                  | Header that carries the client IP, see [proxies](#running-behind-a-proxy)                                                                                        |
| `TRUSTED_PROXY_HOPS`                                      | no                     | `1`                                | How many trusted proxies append to `x-forwarded-for`                                                                                                             |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`                | no                     | `admin@example.com` / random       | Account created by `db:seed`                                                                                                                                     |
| `SEED_ALLOW_PRODUCTION`                                   | no                     | -                                  | Lets `db:seed` run with `NODE_ENV=production`                                                                                                                    |
| `MAILPIT_URL`                                             | no                     | `http://localhost:8025`            | e2e only: Mailpit API for reading OTP emails                                                                                                                     |
| `E2E_BASE_URL`                                            | no                     | `http://localhost:3000`            | e2e only: test an already running deployment                                                                                                                     |

`docker-compose.yaml` also reads a few optional variables: `APP_PREFIX`,
`DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT`, `REDIS_PORT`,
`REDIS_PROXY_PORT`, `MAIL_UI_PORT`, `STORAGE_PORT` and `SRH_TOKEN`. They're listed at the
bottom of `.env.example`.

### OAuth providers

Create an OAuth app with the provider and register this redirect URI
(`BETTER_AUTH_URL` is your public base URL):

| Provider | Redirect / callback URL                       |
| -------- | --------------------------------------------- |
| Google   | `${BETTER_AUTH_URL}/api/auth/callback/google` |
| GitHub   | `${BETTER_AUTH_URL}/api/auth/callback/github` |

Locally that's `http://localhost:3000/api/auth/callback/google` (and
`.../github`). Then set the provider's `*_CLIENT_ID` and `*_CLIENT_SECRET` and
restart. The sign-in and sign-up pages read the configured providers on each
request, so you don't need to rebuild.

### Running behind a proxy

**Run the app behind a reverse proxy.** Rate limits are keyed by client IP, and
Next.js 15 and later have no `request.ip`, so the app reads the address from a
request header. That header has to be one **only your proxy can set**. Without a
proxy, a client can send any address it likes and get a fresh rate-limit bucket
on every request. For that reason `docker compose` publishes the app on
`127.0.0.1` only.

- **Your proxy sets a single-value header** (Cloudflare's `cf-connecting-ip`,
  or nginx with `proxy_set_header X-Real-IP $remote_addr`): set
  `CLIENT_IP_HEADER` to that header. The last value in it is used.
- **You only have `x-forwarded-for`** (the default): set `TRUSTED_PROXY_HOPS`
  to the number of proxies and load balancers in front of the app. The client
  is the entry that many places from the **right**. Each proxy appends what it
  saw, so anything further left might have been written by the client. With one
  proxy (the default of `1`) the last entry is used.

There is one resolver for the whole app: better-auth gets the address it
resolved, so there is no separate list of proxy addresses to keep in step. If
the configured header is missing, pages and actions are bucketed by a coarse
browser fingerprint, and callers of `/api/auth/*` share one bucket per path. The
IP is also saved in each session's `ip_address`. The logic and its tests are in
`src/server/resolve-client-ip.ts` and `src/server/get-ip.ts`.

## Profile pictures

Uploads need an S3-compatible bucket (`S3_*` variables). Without one, the upload
control is hidden. The server checks the file's bytes (PNG, JPEG or WebP, up to
2 MB), re-encodes it to a 256 px WebP without metadata and stores it under
`avatars/<user id>/`. The bucket stays private: the app serves the images from
`/api/avatars/...` to signed-in users. Replacing or removing a picture, or
deleting the account, deletes the old files.

`docker compose` runs [versitygw](https://github.com/versity/versitygw) locally
and creates the `avatars` bucket. In production, create the bucket yourself and
leave `S3_ENDPOINT` empty for AWS S3, or set it to your provider's endpoint.

## Project Structure

```
src/
  app/                    Routing only (thin: pages and layouts call into features/server)
    (auth)/ (dashboard)/ (site)/   route groups, each with its own <html> layout
    api/                  better-auth handler, /api/avatars, /api/health
    sitemap.ts robots.ts manifest.ts global-error.tsx not-found.tsx
  features/               one folder per feature (see "Adding a new feature")
    auth/                 sign-in, sign-up, OTP verify, reset, OAuth buttons
    settings/             profile and picture, email change, password, sessions
    notification/         DB-backed notifications and preferences (the worked example)
    admin/                users + permissions pages (admin only)
    theme/                theme customizer
    site-layout/          header and footer of the public pages
    dashboard-layout/     sidebar, breadcrumbs and command menu
  server/
    actions/client.ts     next-safe-action client hierarchy
    auth/                 better-auth instance, exposed endpoints, session + admin guards
    db/                   Drizzle client + schema aggregator
    rate-limit/           Upstash limiters, fail mode, better-auth storage adapter
    storage/              S3 client and avatar processing
    email/                nodemailer transport + react-email templates
    get-ip.ts resolve-client-ip.ts    client IP resolution
  shared/
    components/           shadcn/ui primitives + shared components
    env/                  validated env vars (@t3-oss/env-nextjs)
    contexts/             React contexts (dashboard-only AuthContext)
    domain/ constants/ hooks/ lib/ utils/
  configs/                site, dashboard navigation and auth configuration
  instrumentation.ts      boot: verifies the mailer; onRequestError -> reportError
  proxy.ts                Next.js proxy (rate limit + optimistic auth redirect.
                          Never the real security gate; see server/auth)
migrations/               Drizzle SQL migrations
e2e/                      Playwright specs
scripts/                  seed.ts, start-standalone.sh, repository-level tests
```

## Architecture

### Server Action client hierarchy (`src/server/actions/client.ts`)

Each client adds one thing on top of the one before it:

```mermaid
flowchart TD
    A["publicAction<br/>logging + error handling"]
    A --> C["authRoutesActionClient<br/>+ stricter auth-route rate limit"]
    A --> D["authenticatedAction<br/>+ requires a valid session"]
    D --> E["rateLimitedAuthenticatedAction<br/>+ per-user rate limit"]
    E --> F["adminAction<br/>+ requires role = admin"]
```

`publicAction` and `authenticatedAction` are building blocks and aren't
exported. Actions use `authRoutesActionClient`,
`rateLimitedAuthenticatedAction` or `adminAction`. `adminAction` sits on top of
`rateLimitedAuthenticatedAction`, so admin mutations are rate limited per user
too.

For errors, throw a better-auth `APIError`, or an `ActionError`
(`src/server/actions/action-error.ts`) for anything else you want the user to
see as written: not found, forbidden and so on. Any other error is replaced with
a generic message and reported. The comment in `action-error.ts` explains why
the two are treated differently.

### Dependency rules

`app -> features -> server -> shared`. [rev-dep](https://rev-dep.com) checks the
resolved imports (`pnpm deps:check`, also in CI), so a relative path can't slip
past. The rules are in `.rev-dep.config.jsonc`:

- A feature's public API is `index.ts` (client-safe) and `server.ts`. Table
  definitions (`server/db-schema.ts`) may also be imported directly.
- `shared/` imports nothing above it (`configs/site-config.ts` is the one
  exception).
- Only `server/auth/better-auth.ts` and `server/db/schema.ts` compose features
  from inside `server/`.
- Nothing server-only is reachable from a feature's `index.ts`.
- No cycles, orphan files, unused exports or unused dependencies. The shadcn kit
  in `shared/components/ui` is exempt from the unused checks.

### Adding a new feature

`src/features/notification` is a complete, working feature. Copy its shape.

1. `server/db-schema.ts`: the table, with an indexed foreign key back to `user`
   if users own the rows. Re-export it from `src/server/db/schema.ts`, run
   `pnpm db:generate` and commit the new folder in `migrations/`.
2. `server/repository.ts`: the queries. Each one takes the scoping id (`userId`,
   or later `organizationId`) as an explicit parameter.
3. `server/<name>-service.ts`: business logic, which calls the repository.
4. `schemas.ts`: Zod schemas with no `userId` field. The id comes from
   `ctx.user.id`, never from client input.
5. `actions/<name>-action.ts`: `next-safe-action` actions built on
   `rateLimitedAuthenticatedAction` (or `adminAction`), and add each new action
   to the lists in `src/features/action-authorization.test.ts`.
6. `hooks/`: TanStack Query hooks that call the actions. Server Components read
   through the service directly and can pass the result in as `initialData`
   (the dashboard layout does this for notifications). Only mutations go
   through actions.
7. `components/`, plus an `index.ts` that exports the client-safe public API
   (keep server-only modules out of it) and a `server.ts` that exports what
   other code may call on the server. Add only the barrels you need.
8. A `feature-<name>` entry under `moduleBoundaries` in `.rev-dep.config.jsonc`.
   `scripts/dependency-rules.test.ts` fails until you add it.
9. Tests next to the code (`schemas.test.ts` is the pattern) and a nav entry in
   `src/configs/dashboard-config.ts`. For admin pages set `adminOnly: true` and
   guard the page with `requireAdmin`.

## Docker

By default, Compose runs only the development infrastructure. The `app` profile
adds the migration job and the app itself:

```bash
pnpm docker:up                                  # postgres, valkey, redis-http-proxy, mailpit, storage
docker compose --profile app up -d --build      # + migrate (runs first, then exits) + app
```

Inside the compose network, the `app` service overrides `DB_URL`, the Upstash
URL and token, the SMTP host, port and TLS mode, and the S3 settings. That way a `.env` written
for `pnpm dev` (with `127.0.0.1`) keeps working.

The standalone image is multi-stage, runs as the non-root `nodejs` user and has
a healthcheck on `/api/health`:

```bash
docker build -t startline .
docker run -p 3000:3000 --env-file .env startline
```

The image installs a pinned pnpm from npm (`--build-arg PNPM_VERSION=...`, and
the default matches CI) because Node 25+ images no longer ship Corepack. Keep
`NODE_VERSION` and `PNPM_VERSION` in the Dockerfile in step with
`.github/workflows/ci.yaml`.

`docker run --env-file` takes values literally. Unlike compose and dotenv, it
doesn't strip quotes or trailing `# comments`, so use plain `KEY=value` lines
in that file.

### Migrations in Docker

The runtime image has no `drizzle-kit` on purpose. Migrations run from a
separate `migrator` target, as a one-off job before (or alongside) each deploy:

```bash
docker build --target migrator -t startline-migrate .
docker run --rm -e DB_URL=postgresql://user:pass@host:5432/db startline-migrate
```

With compose, the `migrate` service builds the same target, points it at the
compose Postgres and has to finish successfully before `app` starts
(`service_completed_successfully`). Locally, `pnpm db:migrate` does the same
job.

The migrator image deletes the Go-built binaries that come with the dev
dependencies: esbuild, the native `tsc` and rev-dep (see the `migrator-deps` stage in the
`Dockerfile`). `drizzle-kit migrate` doesn't use them, and if they stayed, the
Trivy gate would fail on every Go standard-library CVE. Don't run
`drizzle-kit generate` or `studio` inside that image. Run those locally.

### `NEXT_PUBLIC_*` build args

`next build` copies `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_APP_NAME` into the
client bundle, so you can't change them with `docker run`. Pass them when you
build:

```bash
docker build \
  --build-arg NEXT_PUBLIC_APP_URL=https://app.example.com \
  --build-arg NEXT_PUBLIC_APP_NAME="My App" \
  -t startline .
```

The defaults are `http://localhost:3000` and `Startline`. `docker compose ... --build`
reads them from your shell or `.env`. `pnpm docker:build` only forwards
`NEXT_PUBLIC_APP_URL`, so edit the script if you want it to pass more.

The image build runs with `SKIP_ENV_VALIDATION=1`. No secrets are needed at
build time, so one image can be promoted from one environment to the next. The
catch is that code running at import time can't count on schema defaults, which
is why the rate limiters in `src/server/rate-limit/policies.ts` are created
lazily.

## CI/CD

`.github/workflows/ci.yaml` runs on every push and pull request. It has these
jobs:

| Job              | What it does                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `quality`        | typecheck, lint, dependency rules, unit tests with coverage thresholds                                                                     |
| `build`          | production build (with `SKIP_ENV_VALIDATION`, like the Docker build)                                                                       |
| `e2e`            | Postgres, Mailpit and S3 service containers, migrations, integration tests, build with real env validation, Playwright, uploads the report |
| `docker-scan`    | builds the runtime (`app`) and `migrator` (`migrate`) images, then scans each with Trivy (see below)                                       |
| `docker-publish` | pushes both images to GHCR after the scan, `e2e` and `audit` pass, on pushes to `main` and `v*.*.*` tags only                              |
| `audit`          | `pnpm audit --prod --audit-level high` (fails on high/critical advisories in production dependencies)                                      |

### Image scan and publishing

- **Base image:** `node:<version>-trixie-slim` (Debian 13, no build toolchain).
- **Trivy gate:** `docker-scan` fails on **HIGH/CRITICAL vulnerabilities that
  already have a fix** (OS packages and libraries). Unfixed ones are ignored,
  so a base-image CVE you can't patch doesn't block CI. To accept a fixed
  finding, add its CVE id to `.trivyignore` with a reason and a review date.
- **Reports:** the log shows a table, and a SARIF report is also uploaded to the
  repository's **Security > Code scanning** tab. That upload is skipped for fork
  PRs, and on a private repo without GitHub Advanced Security it fails quietly
  without breaking the build.
- **Pinned scanner:** `aquasecurity/trivy-action` is pinned to a full commit SHA
  (v0.36.0, an immutable release), because its tags were hijacked in March 2026.
  Check and update the SHA by hand instead of pointing it at a tag. The job
  that runs it holds no registry credentials.
- **Publishing:** pushes to `main` get `latest` and `sha-<short>`. A `v1.2.3`
  tag gets `1.2.3`, `1.2` and `sha-<short>`. The images are
  `ghcr.io/<owner>/<repo>` (app) and `ghcr.io/<owner>/<repo>-migrate`
  (migrator). New GHCR packages start out private, so change their visibility
  in the package settings if they should be public.
- **OS updates:** CI passes the date as the `APT_REFRESH` build argument, so
  `apt-get upgrade` runs again each day instead of coming from the layer cache.
- **`NEXT_PUBLIC_*`:** these are baked into the client bundle, so set the
  repository **variables** `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_APP_NAME`
  (Settings > Secrets and variables > Actions > Variables) before you rely on a
  published image. Without them, the defaults (`http://localhost:3000` and
  `Startline`) get baked in.

```bash
docker pull ghcr.io/<owner>/<repo>:latest
```

Dependabot (`.github/dependabot.yml`) keeps npm, GitHub Actions, Docker and
compose dependencies up to date. Keep the Node version the same in
`package.json`, the `Dockerfile` and `ci.yaml`.

## Security

- [x] Security headers (HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy)
- [x] Content-Security-Policy, static, set in `next.config.ts` (see below)
- [x] poweredByHeader: false
- [x] Non-root Docker user + container healthcheck (`/api/health`)
- [x] .env excluded from image and git
- [x] Rate limiting (proxy + server actions + better-auth endpoints), with the fail mode set in one place (`rate-limit/check.ts`)
- [x] Client IP taken from one configured header that your reverse proxy sets
- [x] Only the browser-facing `/api/auth/*` endpoints are exposed; session tokens stay server-side
- [x] Uploaded pictures are type-checked, re-encoded and served from a private bucket
- [x] Zod validation on all server actions; admin actions re-checked on the server
- [x] scrypt password hashing (via better-auth)
- [x] No secrets in logs, no personal data in email logs, generic error pages
- [x] Seed script refuses to run in production by default
- [ ] Nonce- or hash-based CSP without `'unsafe-inline'` (optional, see below)

### Content-Security-Policy and the upgrade path

The CSP is a static header set in `next.config.ts` (`default-src 'self'`,
`frame-ancestors 'none'`, `object-src 'none'`, and so on). It still allows
`'unsafe-inline'` for scripts and styles, because Next.js emits inline
bootstrap scripts, and `img-src https:`, because Google and GitHub profile
pictures are https URLs. It's static on purpose. A nonce has to be generated for every
request, which forces every page to render dynamically and turns off static
optimization for the public pages.

To tighten it, follow the
[Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy):

1. **Nonces.** Generate a nonce per request in `src/proxy.ts`, put it in the
   CSP header (`script-src 'self' 'nonce-...' 'strict-dynamic'`) and drop
   `'unsafe-inline'` for scripts. The cost is that every page becomes dynamic.
2. **Subresource Integrity** (experimental in Next.js). A hash-based policy that
   keeps static rendering. Check its current status before you rely on it.
3. Either way, list any third-party origins you add (analytics, fonts, avatar
   CDNs) in the matching directive, and consider narrowing `img-src`.

## License

See [MIT](LICENSE).
