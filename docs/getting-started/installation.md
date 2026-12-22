# Installation

Get the app running on your machine with Postgres, Redis (for rate limiting)
and a mail catcher.

## Prerequisites

| Tool    | Version  | Why                                                           |
| ------- | -------- | ------------------------------------------------------------- |
| Node.js | >= 26.15 | `engines.node` in `package.json`                              |
| pnpm    | >= 12.29 | the only supported package manager (`pnpm-lock.yaml`)         |
| Docker  | recent   | runs Postgres, Valkey, Mailpit and S3 storage through compose |
| Git     | any      | the Husky pre-commit hook needs a repository                  |

## Quick start

```bash
cp .env.example .env        # then set BETTER_AUTH_SECRET: openssl rand -base64 32
pnpm docker:up              # postgres, valkey (+ REST shim), mailpit, S3 storage
pnpm install
pnpm db:migrate             # apply migrations/
pnpm dev                    # http://localhost:3000
```

Open <http://localhost:3000>. Mailpit catches the email the app sends in
development (verification codes, password resets) at <http://localhost:8025>.

`BETTER_AUTH_SECRET` is the only value in `.env.example` you have to fill in.
The other defaults already point at the Docker services. The
[environment variables reference](../reference/environment-variables.md) lists
everything else.

### Seed an admin account

```bash
pnpm db:seed                # admin@example.com + a random password (printed once) + demo notifications
```

The script writes straight to the database, so it works with or without the dev
server. It creates a verified account with the `admin` role. If the account
already exists, it only restores the role and verification. Set
`SEED_ADMIN_EMAIL` or `SEED_ADMIN_PASSWORD` to choose your own. Because it
creates an admin, it refuses to run when `NODE_ENV=production` unless
`SEED_ALLOW_PRODUCTION=true`.

### What the Docker services give you

| Service            | Port (default) | Purpose                                                      |
| ------------------ | -------------- | ------------------------------------------------------------ |
| `postgres`         | 5432           | application database                                         |
| `valkey`           | 6379           | Redis-compatible store                                       |
| `redis-http-proxy` | 8079           | REST shim so `@upstash/ratelimit` works against local Valkey |
| `mailpit`          | 8025 / 1025    | web UI and SMTP catcher                                      |
| `storage`          | 7070           | S3-compatible storage for profile pictures                   |

You can change the ports with the compose variables at the bottom of
`.env.example`. More in [Docker](../operations/docker.md).

### Shortcut with make

On Linux and macOS, `make setup` does the first four steps for you: it creates
`.env` with a generated secret, starts the Docker services, installs
dependencies and runs the migrations. After that, run `make db-seed`, then
`make dev`. See the [Makefile](../reference/makefile.md)
page.

## Check that it works

1. Open `/signup`, create an account and read the code in Mailpit.
2. Enter the code on `/verify-email`, then sign in at `/signin`.
3. You land on `/` (where sign-in redirects to). Open `/dashboard` from there.

You can also run the automated checks:

```bash
pnpm typecheck && pnpm lint && pnpm test
```

## Troubleshooting

**The app exits at boot with a validation error.** The environment is checked
by `src/shared/env/server.ts` and `src/shared/env/client.ts`, and the error
names the missing or malformed variable. Empty strings count as unset.

**"Rate limiting is enabled ... but UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are not set."**
Rate limiting is on by default in production and off everywhere else. Either set
the two Upstash variables (locally, the values in `.env.example` point at the
compose shim) or set `RATE_LIMIT_ENABLED=false`.

**"GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together."** An OAuth
provider needs both values or neither. See
[OAuth providers](../guides/oauth-providers.md).

**`pnpm db:seed` fails with a connection error.** It writes straight to the
database, so check that Postgres is up and `DB_URL` points at it.

**Emails never arrive.** Open Mailpit at <http://localhost:8025> and check that
`SMTP_SERVER_HOST` and `SMTP_SERVER_PORT` match the compose service (`localhost`
and `1025` from your machine). If the mail server can't be reached at startup,
the app logs that once and keeps running.

**Too many requests (HTTP 429).** `.env.example` turns rate limiting on and
raises the auth limit for development. If you lowered the `RATE_LIMIT_*` values,
raise them again (the schema defaults are 300 page requests, 10 auth requests and
60 actions per 60 s) or set `RATE_LIMIT_ENABLED=false`.

**The Husky hook rejects my commit.** Branch names are enforced. See
[Development workflow](../contributing/development-workflow.md#branch-names).

## Next steps

- Read [Project structure](project-structure.md).
- Rename the app. Set `NEXT_PUBLIC_APP_NAME`, then edit
  `src/configs/site-config.ts` (description, author, social links, repository
  URL), `package.json` (`name`, `author`) and the files in `public/`.
- Add your first feature with [Adding a feature](../guides/adding-a-feature.md).
- Replace the sample dashboard content in `src/app/(dashboard)/dashboard/`. The
  stat cards, chart and recent sales are static demo data.
