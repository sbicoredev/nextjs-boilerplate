# Docker

The repository has a multi-stage `Dockerfile` and a `docker-compose.yaml`. The
compose file does two jobs: it provides local development infrastructure, and it
can optionally run the whole app in a container.

## Compose services

| Service            | Image                                      | Profile | Purpose                                              |
| ------------------ | ------------------------------------------ | ------- | ---------------------------------------------------- |
| `postgres`         | `postgres:18.7-alpine`                     | default | database, volume `postgres-data`, healthcheck        |
| `valkey`           | `valkey/valkey:9.2.0-alpine`               | default | Redis-compatible store, healthcheck                  |
| `redis-http-proxy` | `hiett/serverless-redis-http:0.0.10`       | default | REST API in front of Valkey for `@upstash/ratelimit` |
| `mailpit`          | `axllent/mailpit:v1.30`                    | default | SMTP catcher (1025) and web UI (8025)                |
| `storage`          | `versity/versitygw:v1.12.0`                | default | S3-compatible storage (7070), volume `storage-data`  |
| `migrate`          | built from `Dockerfile`, target `migrator` | `app`   | applies migrations, then exits                       |
| `app`              | built from `Dockerfile`, target `runner`   | `app`   | the application on `127.0.0.1:3000`                  |

All the services share the `backend` bridge network.

```bash
pnpm docker:up                                  # default services only
docker compose --profile app up -d --build      # + migrate (first) + app
pnpm docker:down
```

`pnpm docker:up` runs `docker compose up -d` without a profile, so it starts only
the infrastructure you want next to `pnpm dev`.

### How the `app` service differs from `pnpm dev`

Inside the compose network, `127.0.0.1` is the container itself. So the `app` and
`migrate` services override some values from your `.env`:

| Variable                              | Value inside compose                                |
| ------------------------------------- | --------------------------------------------------- |
| `DB_URL`                              | `postgresql://<user>:<password>@postgres:5432/<db>` |
| `UPSTASH_REDIS_REST_URL`              | `http://redis-http-proxy:80`                        |
| `UPSTASH_REDIS_REST_TOKEN`            | `SRH_TOKEN`                                         |
| `SMTP_SERVER_HOST` / `_PORT` / `_TLS` | `mailpit`, `1025`, `none`                           |
| `S3_ENDPOINT` / `S3_BUCKET` / keys    | `http://storage:7070`, `avatars`, the local keys    |

That's why a `.env` written for local `pnpm dev` keeps working. `app` waits for
`migrate` to finish successfully (`service_completed_successfully`), and for
Postgres, Valkey, the REST proxy, Mailpit and storage.

The `app` port is published on the loopback interface only. To serve real
traffic, put a reverse proxy in front of it. See
[Deployment](deployment.md#running-behind-a-reverse-proxy).

The `storage` service creates the `avatars` bucket when it starts and publishes
port 7070 on `127.0.0.1`.

## The Dockerfile

```mermaid
flowchart LR
    base --> pnpm
    base --> runner
    pnpm --> deps
    pnpm --> builder
    deps -->|node_modules| builder
    deps --> md["migrator-deps<br/>(drops esbuild, tsc and rev-dep)"]
    md -->|node_modules| migrator
    pnpm --> migrator
    builder -->|"standalone output"| runner
```

| Stage           | Based on              | What it does                                                              |
| --------------- | --------------------- | ------------------------------------------------------------------------- |
| `base`          | `node:<NODE_VERSION>` | Debian 13 "trixie-slim" image without a build toolchain                   |
| `pnpm`          | `base`                | Installs a pinned pnpm from npm (`PNPM_VERSION`)                          |
| `deps`          | `pnpm`                | `pnpm install --frozen-lockfile` with a cache mount; `HUSKY=0`            |
| `builder`       | `pnpm`                | Copies the source and runs `pnpm build` in standalone mode                |
| `migrator-deps` | `deps`                | Copy of `node_modules` without the esbuild, `tsc` and rev-dep Go binaries |
| `migrator`      | `pnpm`                | Runs `drizzle-kit migrate` against `DB_URL`, then exits                   |
| `runner`        | `base`                | Final image: standalone server, static assets, non-root user              |

`migrator-deps` exists because Trivy flags those Go binaries for Go
standard-library CVEs that you can't patch, and `drizzle-kit migrate` doesn't use
them.

What's in the runtime image:

- It runs as the non-root user `nodejs` (uid 1001).
- It listens on `0.0.0.0:3000`, with `NODE_ENV=production` and Next.js telemetry
  turned off.
- It contains the standalone output only: no `drizzle-kit` and no dev
  dependencies.
- The `HEALTHCHECK` runs every 30 s (5 s timeout, 10 s start period, 3 retries).
  It fetches `/api/health` and fails unless the status is 200.

The image installs pnpm from npm, because Node 25 and later images no longer ship
Corepack. Keep `NODE_VERSION` and `PNPM_VERSION` in the Dockerfile in step with
`package.json` and `.github/workflows/ci.yaml`.

## Build arguments

`APT_REFRESH` is optional. A new value makes `apt-get upgrade` in the `base`
stage run again instead of coming from the layer cache. CI passes the date. To
do the same locally, add `--build-arg APT_REFRESH=$(date -u +%F)`.

`next build` copies `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_APP_NAME` into the
client bundle, so you can't set them with `docker run -e`. Pass them at build
time:

```bash
docker build \
  --build-arg NEXT_PUBLIC_APP_URL=https://app.example.com \
  --build-arg NEXT_PUBLIC_APP_NAME="My App" \
  -t startline .
```

The defaults are `http://localhost:3000` and `Startline`. Compose reads them from your
shell or `.env` when you use `--build`. `pnpm docker:build` forwards only
`NEXT_PUBLIC_APP_URL`, so edit the script if you want it to pass more.

The other build arguments are `NODE_VERSION` (default `26.15.0-trixie-slim`) and
`PNPM_VERSION` (`12.29.0`).

The build runs with `SKIP_ENV_VALIDATION=1`, so **you need no secrets at build
time**, and one image can move from staging to production. You supply every other
variable when the container starts.

## Running the image

```bash
docker build -t startline .
docker run --rm -p 3000:3000 --env-file .env startline
```

Or use `pnpm docker:build` and `pnpm docker:run`.

### Environment files

`docker run --env-file` takes values **literally**. Unlike compose and dotenv, it
doesn't strip quotes or trailing `# comments`. In a file you use with
`docker run`, write plain `KEY=value` lines. In particular, remove the quotes
around `EMAIL_FROM` and `BETTER_AUTH_SECRET` that `.env.example` has. Otherwise
they become part of the value.

With `docker run` you also have to point `DB_URL`, the Upstash URL and the SMTP
host at addresses the container can reach. Nothing overrides them the way compose
does.

## Migrations

The runtime image can't run migrations. Use the `migrator` target as a one-off job
before or alongside each deploy:

```bash
docker build --target migrator -t startline-migrate .
docker run --rm \
  -e DB_URL=postgresql://user:pass@host:5432/db \
  startline-migrate
```

It only needs `DB_URL`. With compose, the `migrate` service does the same thing and
has to succeed before `app` starts. Locally, use `pnpm db:migrate`.

Run migrations before the new app version starts, and write them so the previous
version can live with them. See
[Database and migrations](../guides/database-and-migrations.md#safe-schema-changes).

## Published images

On pushes to `main` and on version tags, CI publishes two images to GitHub
Container Registry once the vulnerability scan, the tests and the audit pass:

| Image                            | Contents     |
| -------------------------------- | ------------ |
| `ghcr.io/<owner>/<repo>`         | the app      |
| `ghcr.io/<owner>/<repo>-migrate` | the migrator |

```bash
docker pull ghcr.io/<owner>/<repo>:latest
```

The tags are `latest` and `sha-<short>` for `main`, and `1.2.3`, `1.2` and
`sha-<short>` for a `v1.2.3` tag. New GHCR packages are private by default. Set the
repository variables `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_APP_NAME` before you
rely on a published image, because they're baked in at build time. See
[CI/CD](ci-cd.md).

## Troubleshooting

| Symptom                                      | Likely cause and fix                                                                           |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| App container cannot reach the database      | `DB_URL` still points at `127.0.0.1` (only compose overrides it)                               |
| Links and emails show `localhost:3000`       | The image was built without the `NEXT_PUBLIC_*` build args                                     |
| `corepack: not found` in a custom Dockerfile | Node 25+ has no Corepack; install pnpm with `npm install -g`                                   |
| Container marked unhealthy                   | `/api/health` returns 503: the database is unreachable or `DB_URL` is wrong                    |
| Everyone gets 429 behind a proxy             | Client IP header misconfigured. See [Deployment](deployment.md#running-behind-a-reverse-proxy) |
| Boot error about Upstash variables           | Rate limiting is on by default in production; supply Upstash credentials or turn it off        |
| Port already in use                          | Change `DB_PORT`, `REDIS_PORT`, `REDIS_PROXY_PORT`, `MAIL_UI_PORT` or `STORAGE_PORT`           |
