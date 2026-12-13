# Next.js Boilerplate

Production-ready Next.js 16 starter with better-auth, Drizzle ORM,
next-safe-action, Tailwind CSS 4, shadcn/ui, Vitest, Playwright, and Docker.

## Documentation

Run `make help` for developer shortcuts (see [Makefile](docs/reference/makefile.md)).
Full documentation lives in [`docs/`](docs/README.md):
[getting started](docs/getting-started/installation.md),
[architecture](docs/architecture/overview.md),
[guides](docs/guides/adding-a-feature.md),
[reference](docs/reference/environment-variables.md),
[operations](docs/operations/deployment.md) and
[contributing](docs/contributing/development-workflow.md). The sections below
are a summary.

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
| Dev Infra      | Docker Compose (PG 18 + Valkey + Mailpit)      |

Requires **Node >= 26.15** and **pnpm >= 12.29** (see `engines` in
`package.json`).

## Features

- **Authentication** - email + password with OTP email verification, password
  reset, session management (list and revoke devices), "remember me".
- **OAuth** - Google and GitHub. A provider turns on by itself when both its
  client id and secret are set; there is nothing else to enable. See
  [OAuth providers](#oauth-providers).
- **Account settings** - update name and profile picture (http(s) URL or
  remove it), change password, **change email** (two steps: a code goes to
  the current address, then another to the new one), and **delete account**
  (password, or a recently signed-in session).
- **Notifications** - stored in Postgres per user, with a bell menu, a
  full-page list (mark read, dismiss, action buttons) and per-user delivery
  preferences. New accounts get a welcome notification. This feature is the
  reference for [adding your own](#adding-a-new-feature).
- **Admin** - `/dashboard/users` (search, change role, ban/unban, revoke
  sessions, delete users) and `/dashboard/permissions` (role/permission
  matrix). Both are hidden from non-admins in the sidebar and return a 404 to
  them; every admin action is also checked on the server.
- **Security defaults** - rate limiting (edge + server actions + better-auth),
  static CSP and security headers, safe redirects, no secrets or PII in logs,
  a seed script that refuses to run in production.
- **Observability hooks** - one `reportError` entry point (`src/shared/lib/error-reporter.ts`)
  used by error boundaries, server actions and `instrumentation.ts`; plug your
  error tracker in there.
- **Ops** - `/api/health` (database check), standalone Docker image with a
  separate migrator target, CI, Dependabot, issue/PR templates.

## Quick Start

```bash
cp .env.example .env        # then set BETTER_AUTH_SECRET: openssl rand -base64 32
pnpm docker:up              # postgres + valkey (+ REST shim) + mailpit
pnpm install
pnpm db:migrate             # apply migrations/
pnpm dev                    # http://localhost:3000 - leave this running
```

Mail sent in development lands in Mailpit at http://localhost:8025.

In another terminal, once the dev server is up:

```bash
pnpm db:seed                # admin@example.com / Admin123! + demo notifications
```

`db:seed` signs up through the real `/api/auth/sign-up/email` endpoint
(better-auth's cookie plugin needs an actual request context), so the dev
server has to already be running - see `scripts/seed.ts`. It refuses to run
with `NODE_ENV=production` unless `SEED_ALLOW_PRODUCTION=true`, because it
creates a well-known admin password.

To run the whole stack in Docker instead of `pnpm dev`, see
[Docker](#docker).

## Scripts

| Command                          | Description                                                |
| -------------------------------- | ---------------------------------------------------------- |
| `pnpm dev`                       | Dev server (Turbopack)                                     |
| `pnpm build`                     | Production build (standalone output)                       |
| `pnpm start`                     | Serve the standalone build (`scripts/start-standalone.sh`) |
| `pnpm lint`                      | Lint check (Biome via Ultracite)                           |
| `pnpm lint:fix`                  | Auto-fix lint                                              |
| `pnpm typecheck`                 | `tsc --noEmit`                                             |
| `pnpm test`                      | Vitest run                                                 |
| `pnpm test:watch`                | Vitest watch                                               |
| `pnpm test:coverage`             | Vitest + coverage                                          |
| `pnpm test:e2e`                  | Playwright (needs a build, Postgres and Mailpit)           |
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

Copy `.env.example` to `.env`; it has a comment for every variable. They are
validated at boot by `src/shared/env/server.ts` and `src/shared/env/client.ts`
(t3-env + Zod), so a missing or malformed value fails fast with a readable
error. Empty strings count as unset.

| Variable                                                 | Required               | Default                            | Purpose                                                                                                                                                          |
| -------------------------------------------------------- | ---------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                               | no                     | `development`                      | `development` / `test` / `production`                                                                                                                            |
| `NEXT_PUBLIC_APP_URL`                                    | yes                    | -                                  | Public URL; **build time**, see [build args](#nextpublic-build-args)                                                                                             |
| `NEXT_PUBLIC_APP_NAME`                                   | yes                    | -                                  | App name; **build time**                                                                                                                                         |
| `DB_URL`                                                 | yes                    | -                                  | Postgres connection string                                                                                                                                       |
| `BETTER_AUTH_URL`                                        | yes                    | -                                  | Public base URL of the app (also used to build OAuth redirect URIs)                                                                                              |
| `BETTER_AUTH_SECRET`                                     | yes                    | -                                  | Signing secret: `openssl rand -base64 32`                                                                                                                        |
| `AUTH_OTP_EXPIRES`                                       | no                     | `300`                              | Seconds an OTP stays valid                                                                                                                                       |
| `AUTH_OTP_ALLOWED_ATTEMPT`                               | no                     | `3`                                | Wrong guesses before an OTP is invalidated                                                                                                                       |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`              | no                     | -                                  | Enable Google sign-in (set both or neither)                                                                                                                      |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`              | no                     | -                                  | Enable GitHub sign-in (set both or neither)                                                                                                                      |
| `SMTP_SERVER_HOST` / `_PORT` / `_USERNAME` / `_PASSWORD` | yes                    | -                                  | SMTP server                                                                                                                                                      |
| `SMTP_SERVER_TLS`                                        | no                     | `auto`                             | `auto` \| `implicit` (465) \| `starttls` (587, upgrade required) \| `none` (dev catchers only). `auto` = implicit on 465, STARTTLS in production, none otherwise |
| `EMAIL_FROM`                                             | yes                    | -                                  | From address, e.g. `Acme <no-reply@acme.com>`                                                                                                                    |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN`                      | if rate limiting is on | -                                  | Upstash REST endpoint                                                                                                                                            |
| `RATE_LIMIT_ENABLED`                                     | no                     | `true` in production, else `false` | Master switch for all rate limiting                                                                                                                              |
| `RATE_LIMIT_TTL` / `RATE_LIMIT_MAX`                      | no                     | `60` / `5`                         | General limit: window (s) / requests per window                                                                                                                  |
| `AUTH_RATE_LIMIT_TTL` / `AUTH_RATE_LIMIT_MAX`            | no                     | `60` / `5`                         | Stricter limit for auth routes                                                                                                                                   |
| `CLIENT_IP_HEADER`                                       | no                     | `x-forwarded-for`                  | Header that carries the client IP, see [proxies](#running-behind-a-proxy)                                                                                        |
| `TRUSTED_PROXY_HOPS`                                     | no                     | `1`                                | Trusted proxies that append to `x-forwarded-for`                                                                                                                 |
| `TRUSTED_PROXIES`                                        | no                     | -                                  | Comma separated proxy IPs/CIDRs for better-auth                                                                                                                  |
| `SEED_ALLOW_PRODUCTION`                                  | no                     | -                                  | Let `db:seed` run with `NODE_ENV=production`                                                                                                                     |
| `MAILPIT_URL`                                            | no                     | `http://localhost:8025`            | e2e only: Mailpit API for reading OTP emails                                                                                                                     |
| `E2E_BASE_URL`                                           | no                     | `http://localhost:3000`            | e2e only: test an already running deployment                                                                                                                     |

`docker-compose.yaml` also reads optional `APP_PREFIX`, `DB_USER`,
`DB_PASSWORD`, `DB_NAME`, `DB_PORT`, `REDIS_PORT`, `REDIS_PROXY_PORT`,
`MAIL_UI_PORT` and `SRH_TOKEN`; they are listed at the bottom of `.env.example`.

### OAuth providers

Create an OAuth app with the provider and register this redirect URI
(`BETTER_AUTH_URL` is your public base URL):

| Provider | Redirect / callback URL                       |
| -------- | --------------------------------------------- |
| Google   | `${BETTER_AUTH_URL}/api/auth/callback/google` |
| GitHub   | `${BETTER_AUTH_URL}/api/auth/callback/github` |

For local development that is `http://localhost:3000/api/auth/callback/google`
(and `.../github`). Then set the provider's `*_CLIENT_ID` and `*_CLIENT_SECRET`
and restart. The sign-in and sign-up pages read the configured providers at
request time, so no rebuild is needed.

### Running behind a proxy

Rate limits are keyed by client IP. Next.js 15+ has no `request.ip`, so the app
reads the address from a request header, and that header must be one **only
your proxy can set**. Anything a client can send freely lets it pick its own
rate-limit bucket.

- **Your proxy sets a single-value header** (Cloudflare `cf-connecting-ip`,
  nginx `proxy_set_header X-Real-IP $remote_addr`, ...): set
  `CLIENT_IP_HEADER` to it. The last value of that header is used.
- **Only `x-forwarded-for`** (the default): set `TRUSTED_PROXY_HOPS` to the
  number of proxies/load balancers you run in front of the app. The client is
  the entry that many places from the **right**, because each proxy appends
  what it saw and everything to the left may have been written by the client.
  With one proxy (the default of `1`) the last entry is used.
- **`TRUSTED_PROXIES`** (comma separated IPs/CIDRs) is passed to better-auth as
  `advanced.ipAddress.trustedProxies`. better-auth skips multi-value headers
  (such as a chained `x-forwarded-for`) unless it is told which proxies to
  trust, so set it when you rely on `x-forwarded-for`; without it better-auth's
  own rate limit and the session `ip_address` may not see a client IP.
- If the configured header is missing, the request is counted under a single
  shared `anonymous` bucket, so a wrong header name shows up quickly as
  "everyone is rate limited together".

The IP also ends up in each session's `ip_address`. Resolution logic and its
tests: `src/server/resolve-client-ip.ts`.

## Project Structure

```
src/
  app/                    Routing only (thin - pages/layouts call into features/server)
    (auth)/ (dashboard)/ (site)/   route groups, each with its own <html> layout
    api/                  better-auth handler, /api/health
    sitemap.ts robots.ts manifest.ts global-error.tsx not-found.tsx
  features/               one folder per feature (see "Adding a new feature")
    auth/                 sign-in, sign-up, OTP verify, reset, OAuth buttons
    settings/             profile, email change, password, sessions, notification prefs
    notification/         DB-backed notifications (the worked example)
    admin/                users + permissions pages (admin only)
    theme/                theme customizer
  server/
    actions/client.ts     next-safe-action client hierarchy
    auth/                 better-auth instance, auth client, session + admin guards
    db/                   Drizzle client + schema aggregator
    rate-limit/           Upstash limiters, fail mode, better-auth storage adapter
    email/                nodemailer transport + react-email templates
    get-ip.ts resolve-client-ip.ts    client IP resolution
  shared/
    components/           shadcn/ui primitives + shared layout components
    env/                  validated env vars (@t3-oss/env-nextjs)
    contexts/             React contexts (dashboard-only AuthContext)
    constants/ hooks/ lib/ utils/
  configs/                site, dashboard navigation and auth configuration
  instrumentation.ts      boot: verifies the mailer; onRequestError -> reportError
  proxy.ts                Next.js proxy (rate limit + optimistic auth redirect -
                          never the real security gate; see features/auth/server)
migrations/               Drizzle SQL migrations
e2e/                      Playwright specs (smoke + auth flow)
scripts/                  seed.ts, start-standalone.sh
```

## Architecture

### Server Action client hierarchy (`src/server/actions/client.ts`)

```
publicAction                       -> logging + error handling (base)
  rateLimitedPublicAction          -> + general IP rate limit
  authRoutesActionClient           -> + stricter auth-route rate limit
  authenticatedAction              -> + requires a valid session
    rateLimitedAuthenticatedAction -> + per-user rate limit
      adminAction                  -> + requires role === "admin"
```

`adminAction` is built on `rateLimitedAuthenticatedAction`, so admin
mutations are rate limited per user as well.

Errors: throw a better-auth `APIError`, or `ActionError` (`src/server/actions/action-error.ts`)
for anything else you want shown to the user verbatim (not found, forbidden,
etc). Any other thrown error is masked to a generic message and reported -
see the comment in `action-error.ts` for why that distinction exists.

### Adding a new feature

`src/features/notification` is the complete, working example: copy its shape.

1. `server/db-schema.ts` - table, with an indexed FK back to `user` if it's
   user-owned. Re-export it from `src/server/db/schema.ts`, then
   `pnpm db:generate` and commit the new file in `migrations/`
   (`migrations/0001_add_notifications.sql` came from exactly this).
2. `server/repository.ts` - queries, each taking the scoping id (`userId`,
   later `organizationId`) as an explicit parameter.
3. `server/<name>-service.ts` - business logic, calls the repository.
4. `schemas.ts` - Zod schemas, no `userId` field (it comes from `ctx.user.id`,
   never from client input).
5. `actions/<name>-action.ts` - `next-safe-action` actions using
   `authenticatedAction` / `rateLimitedAuthenticatedAction` (or `adminAction`).
6. `hooks/` - TanStack Query hooks that call the actions. Server Components
   read through the service directly and can pass the result as `initialData`
   (the dashboard layout does this for notifications); only mutations go
   through actions.
7. `components/` and an `index.ts` exporting the client-safe public API (keep
   server-only modules out of that barrel).
8. Add tests next to the code (`schemas.test.ts` is the pattern) and a nav
   entry in `src/configs/dashboard-config.ts` (`adminOnly: true` for admin
   pages, guarded on the page with `requireAdmin`).

## Docker

Compose runs the dev infrastructure by default; the `app` profile adds the
migration job and the app itself:

```bash
pnpm docker:up                                  # postgres, valkey, redis-http-proxy, mailpit
docker compose --profile app up -d --build      # + migrate (runs first, then exits) + app
```

Inside the compose network the `app` service overrides `DB_URL`, the Upstash
URL/token and the SMTP host/port/TLS so a `.env` written for `pnpm dev`
(`127.0.0.1`) keeps working.

Standalone image (multi-stage, non-root `nodejs` user, healthcheck on
`/api/health`):

```bash
docker build -t nextjs-boilerplate .
docker run -p 3000:3000 --env-file .env nextjs-boilerplate
```

The image installs an exact pnpm from npm (`--build-arg PNPM_VERSION=...`,
default matches CI) because Node 25+ images no longer ship Corepack. Keep
`NODE_VERSION` and `PNPM_VERSION` in the Dockerfile in step with
`.github/workflows/ci.yaml`.

`docker run --env-file` takes values literally: it does not strip quotes or
trailing `# comments`, unlike compose and dotenv. Use plain `KEY=value` lines
there.

### Migrations in Docker

The runtime image deliberately has no `drizzle-kit`. Migrations run from a
separate `migrator` target, as a one-off job before (or alongside) each deploy:

```bash
docker build --target migrator -t nextjs-boilerplate-migrate .
docker run --rm -e DB_URL=postgresql://user:pass@host:5432/db nextjs-boilerplate-migrate
```

With compose, the `migrate` service builds the same target, points at the
compose Postgres and must finish successfully before `app` starts
(`service_completed_successfully`). Locally, `pnpm db:migrate` does the same.

The migrator image deletes the Go-built native binaries that come with the dev
dependencies (esbuild and the native `tsc`; see the `migrator-deps` stage in the
`Dockerfile`). `drizzle-kit migrate` does not use them, and they would otherwise
make the Trivy gate fail on every Go standard-library CVE. Do not run
`drizzle-kit generate` or `studio` inside that image; run those locally.

### `NEXT_PUBLIC_*` build args

`NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_APP_NAME` are inlined into the client
bundle by `next build`, so they cannot be changed at `docker run`. Pass them
when building:

```bash
docker build \
  --build-arg NEXT_PUBLIC_APP_URL=https://app.example.com \
  --build-arg NEXT_PUBLIC_APP_NAME="My App" \
  -t nextjs-boilerplate .
```

Defaults are `http://localhost:3000` and `Acme`. `docker compose ... --build`
reads them from your shell or `.env`; `pnpm docker:build` forwards
`NEXT_PUBLIC_APP_URL` only (edit the script to add more).

The image build runs with `SKIP_ENV_VALIDATION=1`, so no secrets are needed at
build time and one image can be promoted across environments. Code that runs
at import time must therefore not rely on schema defaults (that is why the
rate limiters in `src/server/rate-limit/policies.ts` are created lazily).

## CI/CD

`.github/workflows/ci.yaml` runs on every push/PR with these jobs:

| Job              | What it does                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `quality`        | typecheck, lint, unit tests                                                                                              |
| `build`          | production build (with `SKIP_ENV_VALIDATION`, like the Docker build)                                                     |
| `e2e`            | Postgres + Mailpit service containers, `pnpm db:migrate`, build with real env validation, Playwright, uploads the report |
| `docker-scan`    | builds the runtime (`app`) and `migrator` (`migrate`) images, then scans each with Trivy (see below)                     |
| `docker-publish` | pushes both images to GHCR after the scan passes, on pushes to `main` and `v*.*.*` tags only                             |
| `audit`          | `pnpm audit --prod --audit-level high` (fails on high/critical advisories in production dependencies)                    |

### Image scan and publishing

- **Base image:** `node:<version>-trixie-slim` (Debian 13, no build toolchain).
- **Trivy gate:** `docker-scan` fails on **HIGH/CRITICAL vulnerabilities that
  already have a fix** (OS packages and libraries). Unfixed ones are ignored
  so a base-image CVE you cannot patch does not block CI. To accept a fixed
  finding, add its CVE id to `.trivyignore` with a reason and a review date.
- **Reports:** the log shows a table; a SARIF report is also uploaded to the
  repository's **Security > Code scanning** tab. That upload is skipped for
  fork PRs and does not fail the build on a private repo without GitHub
  Advanced Security.
- **Pinned scanner:** `aquasecurity/trivy-action` is pinned to a full commit
  SHA (v0.36.0, an immutable release) because its tags were hijacked in
  March 2026. Verify and update the SHA by hand, do not point it at a tag.
  The job that runs it holds no registry credentials.
- **Publishing:** `main` pushes get `latest` and `sha-<short>`; a `v1.2.3` tag
  gets `1.2.3`, `1.2` and `sha-<short>`. Images are
  `ghcr.io/<owner>/<repo>` (app) and `ghcr.io/<owner>/<repo>-migrate`
  (migrator). New GHCR packages are private: change their visibility in the
  package settings if they should be public.
- **`NEXT_PUBLIC_*`:** these are baked into the client bundle, so set the
  repository **variables** `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_APP_NAME`
  (Settings > Secrets and variables > Actions > Variables) before relying on a
  published image. Without them the defaults (`http://localhost:3000`,
  `Acme`) are baked in.

```bash
docker pull ghcr.io/<owner>/<repo>:latest
```

Dependabot (`.github/dependabot.yml`) keeps npm, GitHub Actions, Docker and
compose dependencies current. Keep the Node version in `package.json`, `Dockerfile` and
`ci.yaml` in sync.

## Security

- [x] Security headers (HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy)
- [x] Content-Security-Policy - static, set in `next.config.ts` (see below)
- [x] poweredByHeader: false
- [x] Non-root Docker user + container healthcheck (`/api/health`)
- [x] .env excluded from image and git
- [x] Rate limiting (proxy + server actions + better-auth endpoints), fail mode in one place (`rate-limit/check.ts`)
- [x] Client IP taken from a configured trusted header, never from a spoofable one
- [x] Zod validation on all server actions; admin actions re-checked on the server
- [x] scrypt password hashing (via better-auth)
- [x] No secrets in logs, no PII in email logs, generic error pages
- [x] Seed script refuses to run in production by default
- [ ] Nonce- or hash-based CSP without `'unsafe-inline'` (optional, see below)

### Content-Security-Policy and the upgrade path

The CSP is a static header in `next.config.ts`
(`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, ...). It
still allows `'unsafe-inline'` for scripts and styles because Next.js emits
inline bootstrap scripts, and `img-src https:` because a profile picture can
be any https URL. It is static on purpose: a nonce has to be generated per
request, which forces every page to render dynamically and turns off static
optimization for the public pages.

To tighten it, follow the
[Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy):

1. **Nonces** - generate a nonce per request in `src/proxy.ts`, put it in the
   CSP header (`script-src 'self' 'nonce-...' 'strict-dynamic'`) and drop
   `'unsafe-inline'` for scripts. Cost: all pages become dynamic.
2. **Subresource Integrity** (experimental in Next.js) - hash-based policy that
   keeps static rendering. Check its current status before relying on it.
3. Either way, list third-party origins you add (analytics, fonts, avatar
   CDNs) in the matching directive, and consider narrowing `img-src`.

## License

See [MIT](LICENSE).
