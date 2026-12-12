# Installation

Get the app running locally with Postgres, Redis (for rate limiting) and a mail
catcher.

## Prerequisites

| Tool    | Version   | Why                                                           |
| ------- | --------- | ------------------------------------------------------------- |
| Node.js | >= 26.15  | `engines.node` in `package.json`                              |
| pnpm    | >= 12.29  | the only supported package manager (`pnpm-lock.yaml`)         |
| Docker  | recent    | runs Postgres, Valkey and Mailpit through `docker-compose.yaml` |
| Git     | any       | the Husky pre-commit hook needs a repository                  |

## Quick start

```bash
cp .env.example .env        # then set BETTER_AUTH_SECRET: openssl rand -base64 32
pnpm docker:up              # postgres + valkey (+ REST shim) + mailpit
pnpm install
pnpm db:migrate             # apply migrations/
pnpm dev                    # http://localhost:3000, leave this running
```

Open <http://localhost:3000>. Email sent in development (verification codes,
password resets) is caught by Mailpit at <http://localhost:8025>.

`BETTER_AUTH_SECRET` is the only value in `.env.example` you must fill in. The
other defaults point at the Docker services. See
[Environment variables](../reference/environment-variables.md) for the full
list.

### Seed an admin account

With the dev server running, in another terminal:

```bash
pnpm db:seed                # admin@example.com / Admin123! + demo notifications
```

The seed script signs up through the real `/api/auth/sign-up/email` endpoint, so
the dev server must already be up. It then marks the account as verified and
grants the `admin` role directly in the database. It refuses to run when
`NODE_ENV=production` unless `SEED_ALLOW_PRODUCTION=true`, because it creates a
well-known password. Never run it against a real database.

### What the Docker services give you

| Service            | Port (default) | Purpose                                                        |
| ------------------ | -------------- | -------------------------------------------------------------- |
| `postgres`         | 5432           | application database                                           |
| `valkey`           | 6379           | Redis-compatible store                                         |
| `redis-http-proxy` | 8079           | REST shim so `@upstash/ratelimit` works against local Valkey   |
| `mailpit`          | 8025 / 1025    | web UI and SMTP catcher                                        |

Ports can be changed with the compose variables listed at the bottom of
`.env.example`. See [Docker](../operations/docker.md).

### Shortcut with make

On Linux and macOS, `make setup` does the first four steps for you (it creates
`.env` with a generated secret, starts Docker services, installs dependencies and
migrates). Then run `make dev` and `make db-seed`. See
[Makefile](../reference/makefile.md).

## Check that it works

1. Open `/signup`, create an account and read the code in Mailpit.
2. Enter the code on `/verify-email`, then sign in at `/signin`.
3. You land on `/` (the sign-in redirect target); open `/dashboard`.

Or run the automated checks:

```bash
pnpm typecheck && pnpm lint && pnpm test
```

## Troubleshooting

**The app exits at boot with a validation error.** Environment variables are
validated by `src/shared/env/server.ts` and `src/shared/env/client.ts`. The error
names the missing or malformed variable. Empty strings count as unset.

**"Rate limiting is enabled ... but UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are not set."**
Rate limiting defaults to on in production and off elsewhere. Either set the two
Upstash variables (locally, the values in `.env.example` point at the compose
shim) or set `RATE_LIMIT_ENABLED=false`.

**"GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together."** An OAuth
provider needs both halves, or neither. See
[OAuth providers](../guides/oauth-providers.md).

**`pnpm db:seed` fails with a connection error.** It needs `pnpm dev` running at
`BETTER_AUTH_URL` (default `http://localhost:3000`).

**Emails never arrive.** Check Mailpit at <http://localhost:8025> and that
`SMTP_SERVER_HOST`/`SMTP_SERVER_PORT` match the compose service (`localhost` and
`1025` from your machine). A mail server that cannot be reached at startup is
reported once in the logs but does not stop the app.

**Too many requests (HTTP 429).** The `.env.example` limits are relaxed for
development (30 requests per 10 s). If you lowered them, or removed
`RATE_LIMIT_TTL`/`RATE_LIMIT_MAX` so the stricter schema defaults (5 per 60 s)
apply, raise them or set `RATE_LIMIT_ENABLED=false`.

**The Husky hook rejects my commit.** Branch names are enforced. See
[Development workflow](../contributing/development-workflow.md#branch-names).

## Next steps

- Read [Project structure](project-structure.md).
- Rename the app: set `NEXT_PUBLIC_APP_NAME`, then edit
  `src/configs/site-config.ts` (description, author, social links, repository
  URL), `package.json` (`name`, `author`) and the files in `public/`.
- Add your first feature: [Adding a feature](../guides/adding-a-feature.md).
- Replace the sample dashboard content in `src/app/(dashboard)/dashboard/`. The
  stat cards, chart and recent sales are static demo data.
