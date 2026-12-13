# Environment variables

Copy `.env.example` to `.env`. Every variable is validated at boot by
`src/shared/env/server.ts` and `src/shared/env/client.ts` (t3-env and Zod), so a
missing or malformed value stops the app with a readable error. **Empty strings
count as unset.**

`next.config.ts` imports both modules, so `next build` validates too, unless
`SKIP_ENV_VALIDATION` is set (see [Build-time behaviour](#build-time-behaviour)).

## Application and build-time

| Variable               | Required | Default       | Description                                                                                                    |
| ---------------------- | -------- | ------------- | -------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`             | no       | `development` | `development`, `test` or `production`. Enables secure cookies, STARTTLS auto mode and rate limiting by default |
| `NEXT_PUBLIC_APP_URL`  | yes      |               | Public URL (a valid URL). **Inlined at build time**                                                            |
| `NEXT_PUBLIC_APP_NAME` | yes      |               | App name used in titles, emails and the manifest. **Inlined at build time**                                    |

`NEXT_PUBLIC_*` values are baked into the client bundle by `next build`. Changing
them requires a rebuild; for Docker they are build arguments. See
[Docker](../operations/docker.md#build-arguments).

## Database

| Variable | Required | Default | Description                                                                                                      |
| -------- | -------- | ------- | ---------------------------------------------------------------------------------------------------------------- |
| `DB_URL` | yes      |         | PostgreSQL connection string (a valid URL), for example `postgresql://postgres:postgres@127.0.0.1:5432/postgres` |

## Authentication

| Variable                   | Required | Default | Description                                                                                                                                        |
| -------------------------- | -------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BETTER_AUTH_URL`          | yes      |         | Public base URL of the app. Also builds OAuth redirect URIs                                                                                        |
| `BETTER_AUTH_SECRET`       | yes      |         | Signing and encryption secret. Generate with `openssl rand -base64 32`. Keep it identical across instances and never reuse it between environments |
| `AUTH_OTP_EXPIRES`         | no       | `300`   | Seconds an OTP stays valid                                                                                                                         |
| `AUTH_OTP_ALLOWED_ATTEMPT` | no       | `3`     | Wrong guesses before an OTP is invalidated                                                                                                         |

### OAuth (optional)

| Variable                                    | Description            |
| ------------------------------------------- | ---------------------- |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Enables Google sign-in |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Enables GitHub sign-in |

Set both values of a pair or neither; one without the other fails at boot. See
[OAuth providers](../guides/oauth-providers.md).

## Email

| Variable               | Required | Default | Description                                                                                                                                                   |
| ---------------------- | -------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SMTP_SERVER_HOST`     | yes      |         | SMTP host                                                                                                                                                     |
| `SMTP_SERVER_PORT`     | yes      |         | SMTP port (number)                                                                                                                                            |
| `SMTP_SERVER_USERNAME` | yes      |         | SMTP user                                                                                                                                                     |
| `SMTP_SERVER_PASSWORD` | yes      |         | SMTP password                                                                                                                                                 |
| `SMTP_SERVER_TLS`      | no       | `auto`  | `auto`, `implicit` (465), `starttls` (587, upgrade required) or `none` (dev catchers only). `auto` is implicit on 465, STARTTLS in production, none otherwise |
| `EMAIL_FROM`           | yes      |         | From address, for example `Acme <no-reply@acme.com>`                                                                                                          |

See [Email](../guides/email.md).

## Rate limiting

| Variable                   | Required                 | Default                            | Description                                           |
| -------------------------- | ------------------------ | ---------------------------------- | ----------------------------------------------------- |
| `RATE_LIMIT_ENABLED`       | no                       | `true` in production, else `false` | Master switch. Must be the string `true` or `false`   |
| `UPSTASH_REDIS_REST_URL`   | when rate limiting is on |                                    | Upstash REST endpoint (a valid URL)                   |
| `UPSTASH_REDIS_REST_TOKEN` | when rate limiting is on |                                    | Upstash REST token                                    |
| `RATE_LIMIT_TTL`           | no                       | `60`                               | General window, seconds                               |
| `RATE_LIMIT_MAX`           | no                       | `5`                                | General requests per window (also the per-user limit) |
| `AUTH_RATE_LIMIT_TTL`      | no                       | `60`                               | Auth-route window, seconds                            |
| `AUTH_RATE_LIMIT_MAX`      | no                       | `5`                                | Auth-route requests per window                        |

With rate limiting enabled, the app refuses to boot if the two Upstash variables
are missing. `.env.example` loosens the limits to 30 requests per 10 seconds for
local development. See [Rate limiting](../architecture/rate-limiting.md).

## Reverse proxy and client IP

| Variable             | Required | Default           | Description                                                                                                        |
| -------------------- | -------- | ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| `CLIENT_IP_HEADER`   | no       | `x-forwarded-for` | Header carrying the client IP. Must be one only your proxy can set                                                 |
| `TRUSTED_PROXY_HOPS` | no       | `1`               | Trusted proxies appending to `x-forwarded-for`; the client is that many entries from the right. Integer, minimum 1 |
| `TRUSTED_PROXIES`    | no       |                   | Comma-separated proxy IPs or CIDRs handed to better-auth as `trustedProxies`                                       |

See [Deployment](../operations/deployment.md#running-behind-a-reverse-proxy).

## Development and test only

| Variable                | Default                 | Description                                                           |
| ----------------------- | ----------------------- | --------------------------------------------------------------------- |
| `SEED_ALLOW_PRODUCTION` |                         | Set to `true` to let `pnpm db:seed` run with `NODE_ENV=production`    |
| `MAILPIT_URL`           | `http://localhost:8025` | e2e: Mailpit API used to read OTP emails                              |
| `E2E_BASE_URL`          | `http://localhost:3000` | e2e: test a running deployment instead of starting a server           |
| `SKIP_ENV_VALIDATION`   |                         | Skip env validation (builds, tests). Set by the Dockerfile and Vitest |

These are read directly from `process.env` by scripts and test tooling, not by the
env schema (except `SKIP_ENV_VALIDATION`).

## Docker Compose only

Read by `docker-compose.yaml` for container names, ports and credentials. The
app never reads them. Keep `DB_URL` in step with `DB_USER`, `DB_PASSWORD` and
`DB_NAME`.

| Variable           | Default                              |
| ------------------ | ------------------------------------ |
| `APP_PREFIX`       | `nextjs-boilerplate`                 |
| `DB_USER`          | `postgres`                           |
| `DB_PASSWORD`      | `postgres`                           |
| `DB_NAME`          | `postgres`                           |
| `DB_PORT`          | `5432`                               |
| `REDIS_PORT`       | `6379`                               |
| `REDIS_PROXY_PORT` | `8079`                               |
| `MAIL_UI_PORT`     | `8025`                               |
| `SRH_TOKEN`        | `local-dev-token-not-for-production` |

## Build-time behaviour

`SKIP_ENV_VALIDATION=1` bypasses the schema. The Dockerfile and CI `build` job set
it, so an image can be built without secrets and promoted across environments.
Two consequences:

- t3-env **does not apply schema defaults** while it is set. Code that runs at
  import time must not rely on defaults (the rate limiters are created lazily for
  this reason, and `better-auth.ts` uses `??` fallbacks).
- The cross-field checks (Upstash required when rate limiting is on, OAuth pairs)
  are skipped too.

The CI `e2e` job builds **without** `SKIP_ENV_VALIDATION`, so real validation runs
once per pipeline.

## Adding a variable

1. Add it to the schema in `src/shared/env/server.ts` (or `client.ts` with the
   `NEXT_PUBLIC_` prefix and an entry in `runtimeEnv`).
2. Document it in `.env.example` with a comment.
3. Add it to this page.
4. If it is a `NEXT_PUBLIC_*` value, add a build argument to the Dockerfile,
   `docker-compose.yaml` and the CI build steps.
5. Use `serverEnv.NAME` in code, never `process.env.NAME`.
