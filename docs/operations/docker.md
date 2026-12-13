# Docker

The repository contains a multi-stage `Dockerfile` and a `docker-compose.yaml`
that serves two purposes: local development infrastructure, and an optional
full-stack run of the app container.

## Compose services

| Service            | Image                                      | Profile | Purpose                                              |
| ------------------ | ------------------------------------------ | ------- | ---------------------------------------------------- |
| `postgres`         | `postgres:18.7-alpine`                     | default | database, volume `postgres-data`, healthcheck        |
| `valkey`           | `valkey/valkey:9.2.0-alpine`               | default | Redis-compatible store, healthcheck                  |
| `redis-http-proxy` | `hiett/serverless-redis-http:0.0.10`       | default | REST API in front of Valkey for `@upstash/ratelimit` |
| `mailpit`          | `axllent/mailpit:v1.30`                    | default | SMTP catcher (1025) and web UI (8025)                |
| `migrate`          | built from `Dockerfile`, target `migrator` | `app`   | applies migrations, then exits                       |
| `app`              | built from `Dockerfile`, target `runner`   | `app`   | the application on port 3000                         |

All services share the `backend` bridge network.

```bash
pnpm docker:up                                  # default services only
docker compose --profile app up -d --build      # + migrate (first) + app
pnpm docker:down
```

`pnpm docker:up` runs `docker compose up -d` without a profile, so it starts only
the infrastructure you need next to `pnpm dev`.

### How the `app` service differs from `pnpm dev`

Inside the compose network, `127.0.0.1` is the container itself, so the `app` and
`migrate` services override values from your `.env`:

| Variable                              | Value inside compose                                |
| ------------------------------------- | --------------------------------------------------- |
| `DB_URL`                              | `postgresql://<user>:<password>@postgres:5432/<db>` |
| `UPSTASH_REDIS_REST_URL`              | `http://redis-http-proxy:80`                        |
| `UPSTASH_REDIS_REST_TOKEN`            | `SRH_TOKEN`                                         |
| `SMTP_SERVER_HOST` / `_PORT` / `_TLS` | `mailpit`, `1025`, `none`                           |

A `.env` written for local `pnpm dev` therefore keeps working. `app` waits for
`migrate` to complete successfully (`service_completed_successfully`) and for
Postgres, Valkey, the REST proxy and Mailpit.

## The Dockerfile

Stages:

| Stage      | Based on              | What it does                                                   |
| ---------- | --------------------- | -------------------------------------------------------------- |
| `base`     | `node:<NODE_VERSION>` | Debian 13 "trixie-slim" image without a build toolchain        |
| `pnpm`     | `base`                | Installs an exact pnpm from npm (`PNPM_VERSION`)               |
| `deps`     | `pnpm`                | `pnpm install --frozen-lockfile` with a cache mount; `HUSKY=0` |
| `builder`  | `pnpm`                | Copies the source and runs `pnpm build` in standalone mode     |
| `migrator` | `pnpm`                | Runs `drizzle-kit migrate` against `DB_URL`, then exits        |
| `runner`   | `base`                | Final image: standalone server, static assets, non-root user   |

Runtime image details:

- Runs as the non-root user `nodejs` (uid 1001).
- Listens on `0.0.0.0:3000`; `NODE_ENV=production`; Next.js telemetry disabled.
- Contains the standalone output only: no `drizzle-kit`, no dev dependencies.
- `HEALTHCHECK` every 30 s (5 s timeout, 10 s start period, 3 retries) fetches
  `/api/health` and fails unless the status is 200.

The image installs pnpm from npm because Node 25 and later images no longer ship
Corepack. Keep `NODE_VERSION` and `PNPM_VERSION` in the Dockerfile in step with
`package.json` and `.github/workflows/ci.yaml`.

## Build arguments

`NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_APP_NAME` are inlined into the client
bundle by `next build`, so they cannot be set with `docker run -e`. Pass them at
build time:

```bash
docker build \
  --build-arg NEXT_PUBLIC_APP_URL=https://app.example.com \
  --build-arg NEXT_PUBLIC_APP_NAME="My App" \
  -t nextjs-boilerplate .
```

Defaults are `http://localhost:3000` and `Acme`. Compose reads them from your
shell or `.env` when you use `--build`. `pnpm docker:build` forwards only
`NEXT_PUBLIC_APP_URL`; edit the script to add more.

Other build arguments: `NODE_VERSION` (defaults to `26.15.0-trixie-slim`) and
`PNPM_VERSION` (`12.29.0`).

The build runs with `SKIP_ENV_VALIDATION=1`, so **no secrets are needed at build
time** and one image can be promoted from staging to production. All other
variables are supplied when the container starts.

## Running the image

```bash
docker build -t nextjs-boilerplate .
docker run --rm -p 3000:3000 --env-file .env nextjs-boilerplate
```

or `pnpm docker:build` and `pnpm docker:run`.

### Environment files

`docker run --env-file` takes values **literally**. Unlike compose and dotenv, it
does not strip quotes or trailing `# comments`. In a file for `docker run`, write
plain `KEY=value` lines. In particular, remove the quotes around `EMAIL_FROM`
and `BETTER_AUTH_SECRET` that `.env.example` contains, or they become part of the
value.

For `docker run` you must also point `DB_URL`, the Upstash URL and the SMTP host
at addresses reachable from inside the container; nothing overrides them as
compose does.

## Migrations

The runtime image cannot migrate. Use the `migrator` target as a one-off job
before or alongside each deploy:

```bash
docker build --target migrator -t nextjs-boilerplate-migrate .
docker run --rm \
  -e DB_URL=postgresql://user:pass@host:5432/db \
  nextjs-boilerplate-migrate
```

Only `DB_URL` is needed. With compose, the `migrate` service does the same and
must succeed before `app` starts. Locally use `pnpm db:migrate`.

Run migrations before the new app version starts, and write migrations that the
previous version can tolerate. See
[Database and migrations](../guides/database-and-migrations.md#safe-schema-changes).

## Published images

On pushes to `main` and version tags, CI publishes two images to GitHub Container
Registry after the vulnerability scan passes:

| Image                            | Contents     |
| -------------------------------- | ------------ |
| `ghcr.io/<owner>/<repo>`         | the app      |
| `ghcr.io/<owner>/<repo>-migrate` | the migrator |

```bash
docker pull ghcr.io/<owner>/<repo>:latest
```

Tags: `latest` and `sha-<short>` for `main`; `1.2.3`, `1.2` and `sha-<short>` for
a `v1.2.3` tag. New GHCR packages are private by default. Set the repository
variables `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_APP_NAME` before relying on a
published image, because they are baked in at build time. See
[CI/CD](ci-cd.md).

## Troubleshooting

| Symptom                                      | Likely cause and fix                                                                           |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| App container cannot reach the database      | `DB_URL` still points at `127.0.0.1` (only compose overrides it)                               |
| Links and emails show `localhost:3000`       | Image was built without the `NEXT_PUBLIC_*` build args                                         |
| `corepack: not found` in a custom Dockerfile | Node 25+ has no Corepack; install pnpm with `npm install -g`                                   |
| Container marked unhealthy                   | `/api/health` returns 503: the database is unreachable or `DB_URL` is wrong                    |
| Everyone gets 429 behind a proxy             | Client IP header misconfigured. See [Deployment](deployment.md#running-behind-a-reverse-proxy) |
| Boot error about Upstash variables           | Rate limiting is on by default in production; supply Upstash credentials or disable it         |
| Port already in use                          | Change `DB_PORT`, `REDIS_PORT`, `REDIS_PROXY_PORT` or `MAIL_UI_PORT`                           |
