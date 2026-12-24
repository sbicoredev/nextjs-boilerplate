# Environment variables

Copy `.env.example` to `.env`. `src/shared/env/server.ts` and
`src/shared/env/client.ts` (t3-env and Zod) check every variable at boot, so a
missing or malformed value stops the app with a readable error. **Empty strings
count as unset.**

`next.config.ts` imports both modules, so `next build` validates too, unless
`SKIP_ENV_VALIDATION` is set (see [Build-time behavior](#build-time-behavior)).

## Application and build-time

| Variable               | Required | Default       | Description                                                                                                        |
| ---------------------- | -------- | ------------- | ------------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`             | no       | `development` | `development`, `test` or `production`. Turns on secure cookies, STARTTLS in auto mode and rate limiting by default |
| `NEXT_PUBLIC_APP_URL`  | yes      |               | Public URL (a valid URL). **Inlined at build time**                                                                |
| `NEXT_PUBLIC_APP_NAME` | yes      |               | App name used in titles, emails and the manifest. **Inlined at build time**                                        |

`next build` bakes `NEXT_PUBLIC_*` values into the client bundle. To change them,
you have to rebuild. With Docker, they're build arguments. See
[Docker](../operations/docker.md#build-arguments).

## Database

| Variable | Required | Default | Description                                                                                                      |
| -------- | -------- | ------- | ---------------------------------------------------------------------------------------------------------------- |
| `DB_URL` | yes      |         | PostgreSQL connection string (a valid URL), for example `postgresql://postgres:postgres@127.0.0.1:5432/postgres` |

## Authentication

| Variable                   | Required | Default | Description                                                                                                                                           |
| -------------------------- | -------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BETTER_AUTH_URL`          | yes      |         | Public base URL of the app. Also used to build OAuth redirect URIs                                                                                    |
| `BETTER_AUTH_SECRET`       | yes      |         | Signing and encryption secret. Generate it with `openssl rand -base64 32`. Keep it the same across instances, and never reuse it between environments |
| `AUTH_OTP_EXPIRES`         | no       | `300`   | Seconds an OTP stays valid                                                                                                                            |
| `AUTH_OTP_ALLOWED_ATTEMPT` | no       | `3`     | Wrong guesses before an OTP is invalidated                                                                                                            |

### OAuth (optional)

| Variable                                    | Description             |
| ------------------------------------------- | ----------------------- |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Turns on Google sign-in |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Turns on GitHub sign-in |

Set both values of a pair, or neither. One without the other fails at boot. See
[OAuth providers](../guides/oauth-providers.md).

## Email

| Variable               | Required | Default | Description                                                                                                                                                   |
| ---------------------- | -------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SMTP_SERVER_HOST`     | yes      |         | SMTP host                                                                                                                                                     |
| `SMTP_SERVER_PORT`     | yes      |         | SMTP port (number)                                                                                                                                            |
| `SMTP_SERVER_USERNAME` | yes      |         | SMTP user                                                                                                                                                     |
| `SMTP_SERVER_PASSWORD` | yes      |         | SMTP password                                                                                                                                                 |
| `SMTP_SERVER_TLS`      | no       | `auto`  | `auto`, `implicit` (465), `starttls` (587, upgrade required) or `none` (dev catchers only). `auto` is implicit on 465, STARTTLS in production, none otherwise |
| `EMAIL_FROM`           | yes      |         | From address, for example `Startline <no-reply@startline.example>`                                                                                            |

See [Email](../guides/email.md).

## Object storage (optional)

Profile picture uploads use any S3-compatible service.

| Variable               | Required | Default     | Description                                                                                    |
| ---------------------- | -------- | ----------- | ---------------------------------------------------------------------------------------------- |
| `S3_BUCKET`            | no       |             | Bucket for uploads. Keep it private                                                            |
| `S3_ACCESS_KEY_ID`     | no       |             | Access key                                                                                     |
| `S3_SECRET_ACCESS_KEY` | no       |             | Secret key                                                                                     |
| `S3_ENDPOINT`          | no       |             | Leave empty for AWS S3. Otherwise a URL; the bucket is then addressed as `<endpoint>/<bucket>` |
| `S3_REGION`            | no       | `us-east-1` | Region (`auto` for Cloudflare R2)                                                              |

Set the bucket and both keys, or none of them: a partial set fails at boot.
Without them the upload control is hidden. See
[Deployment](../operations/deployment.md#object-storage).

## Rate limiting

| Variable                   | Required                 | Default                            | Description                                         |
| -------------------------- | ------------------------ | ---------------------------------- | --------------------------------------------------- |
| `RATE_LIMIT_ENABLED`       | no                       | `true` in production, else `false` | Master switch. Must be the string `true` or `false` |
| `UPSTASH_REDIS_REST_URL`   | when rate limiting is on |                                    | Upstash REST endpoint (a valid URL)                 |
| `UPSTASH_REDIS_REST_TOKEN` | when rate limiting is on |                                    | Upstash REST token                                  |
| `RATE_LIMIT_TTL`           | no                       | `60`                               | General window, in seconds                          |
| `RATE_LIMIT_MAX`           | no                       | `300`                              | General requests per window, per client IP          |
| `AUTH_RATE_LIMIT_TTL`      | no                       | `60`                               | Auth window, in seconds                             |
| `AUTH_RATE_LIMIT_MAX`      | no                       | `10`                               | Auth requests per window, per client IP             |
| `USER_RATE_LIMIT_TTL`      | no                       | `60`                               | Per-user action window, in seconds                  |
| `USER_RATE_LIMIT_MAX`      | no                       | `60`                               | Per-user, per-action requests per window            |

With rate limiting on, the app refuses to boot if the two Upstash variables are
missing. `.env.example` sets `RATE_LIMIT_ENABLED=true` and raises
`AUTH_RATE_LIMIT_MAX` to 30 for local development. See
[Rate limiting](../architecture/rate-limiting.md).

## Reverse proxy and client IP

| Variable             | Required | Default           | Description                                                                                                          |
| -------------------- | -------- | ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| `CLIENT_IP_HEADER`   | no       | `x-forwarded-for` | Header that carries the client IP. Must be one only your proxy can set                                               |
| `TRUSTED_PROXY_HOPS` | no       | `1`               | Trusted proxies that append to `x-forwarded-for`; the client is that many entries from the right. Integer, minimum 1 |

The app needs a reverse proxy in front of it for these to be trustworthy. See
[Deployment](../operations/deployment.md#running-behind-a-reverse-proxy).

## Development and test only

| Variable                | Default                 | Description                                                           |
| ----------------------- | ----------------------- | --------------------------------------------------------------------- |
| `SEED_ALLOW_PRODUCTION` |                         | Set to `true` to let `pnpm db:seed` run with `NODE_ENV=production`    |
| `SEED_ADMIN_EMAIL`      | `admin@example.com`     | Email of the admin account `pnpm db:seed` creates                     |
| `SEED_ADMIN_PASSWORD`   | random, printed once    | Password for that account (must meet the password policy)             |
| `MAILPIT_URL`           | `http://localhost:8025` | e2e: the Mailpit API used to read OTP emails                          |
| `E2E_BASE_URL`          | `http://localhost:3000` | e2e: test a running deployment instead of starting a server           |
| `SKIP_ENV_VALIDATION`   |                         | Skip env validation (builds, tests). The Dockerfile and Vitest set it |

Scripts and test tooling read these straight from `process.env`. The env schema
doesn't cover them, except for `SKIP_ENV_VALIDATION`.

## Docker Compose only

`docker-compose.yaml` reads these for container names, ports and credentials. The
app never reads them. Compose also passes `S3_ACCESS_KEY_ID` and
`S3_SECRET_ACCESS_KEY` to its local storage service as the root credentials. Keep `DB_URL` in step with `DB_USER`, `DB_PASSWORD` and
`DB_NAME`.

| Variable           | Default                              |
| ------------------ | ------------------------------------ |
| `APP_PREFIX`       | `startline`                          |
| `DB_USER`          | `postgres`                           |
| `DB_PASSWORD`      | `postgres`                           |
| `DB_NAME`          | `postgres`                           |
| `DB_PORT`          | `5432`                               |
| `REDIS_PORT`       | `6379`                               |
| `REDIS_PROXY_PORT` | `8079`                               |
| `MAIL_UI_PORT`     | `8025`                               |
| `SRH_TOKEN`        | `local-dev-token-not-for-production` |
| `STORAGE_PORT`     | `7070`                               |

## Build-time behavior

`SKIP_ENV_VALIDATION=1` bypasses the schema. The Dockerfile and the CI `build` job
set it, so you can build an image without secrets and promote it between
environments. It has two consequences:

- t3-env **doesn't apply schema defaults** while it's set. Code that runs at
  import time can't rely on defaults. That's why the rate limiters are created
  lazily, and why `better-auth.ts` uses `??` fallbacks.
- The cross-field checks (Upstash required when rate limiting is on, OAuth pairs,
  the S3 set) are skipped too.

The CI `e2e` job builds **without** `SKIP_ENV_VALIDATION`, so real validation runs
once in every pipeline.

## Adding a variable

1. Add it to the schema in `src/shared/env/server.ts` (or to `client.ts` with the
   `NEXT_PUBLIC_` prefix and an entry in `runtimeEnv`).
2. Document it in `.env.example` with a comment.
3. Add it to this page.
4. If it's a `NEXT_PUBLIC_*` value, add a build argument to the Dockerfile,
   `docker-compose.yaml` and the CI build steps.
5. Use `serverEnv.NAME` in code, never `process.env.NAME`.
