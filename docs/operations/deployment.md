# Deployment

The recommended way to ship this app is the Docker image built from the
repository's `Dockerfile`. This page covers what a production environment needs,
wherever it runs (a VM, Kubernetes, ECS, Fly, Render and so on).

## What you need

| Component       | Requirement                                                                               |
| --------------- | ----------------------------------------------------------------------------------------- |
| App runtime     | The `runner` image, or Node >= 26.15 running the standalone build                         |
| PostgreSQL      | Reachable through `DB_URL`; managed Postgres is fine                                      |
| Redis (Upstash) | An Upstash Redis REST URL and token, because rate limiting is on by default in production |
| SMTP            | A transactional email provider                                                            |
| Reverse proxy   | **Required.** It sets the client IP header that rate limiting trusts                      |
| Object storage  | Optional S3-compatible bucket, for profile pictures                                       |
| HTTPS           | Terminated by your proxy or platform. HSTS and secure cookies assume it                   |
| Migration job   | The `migrator` image, run before each deploy                                              |

## Deploy steps

1. **Build** the image with your production `NEXT_PUBLIC_*` values, because they
   get baked in:

   ```bash
   docker build \
     --build-arg NEXT_PUBLIC_APP_URL=https://app.example.com \
     --build-arg NEXT_PUBLIC_APP_NAME="My App" \
     -t my-app .
   ```

   Or pull the image CI published to GHCR. You don't need any secrets at build
   time.
2. **Migrate** the database with the migrator image. See
   [Docker](docker.md#migrations).
3. **Start** the app container with the environment below.
4. **Verify** that `GET /api/health` returns `200`. Then sign up and check that a
   verification email arrives.

## Production environment

Set these in your platform's secret store, never in the image:

| Variable                                                 | Value                                                            |
| -------------------------------------------------------- | ---------------------------------------------------------------- |
| `NODE_ENV`                                               | `production` (the image sets it)                                 |
| `DB_URL`                                                 | production connection string, with SSL if your provider needs it |
| `BETTER_AUTH_URL`                                        | the public base URL, `https://...`                               |
| `BETTER_AUTH_SECRET`                                     | a unique random value: `openssl rand -base64 32`                 |
| `SMTP_SERVER_*`, `EMAIL_FROM`                            | your provider. Use port 587 (`starttls`) or 465 (`implicit`)     |
| `UPSTASH_REDIS_REST_URL`, `_TOKEN`                       | from the Upstash console                                         |
| `RATE_LIMIT_*`, `AUTH_RATE_LIMIT_*`, `USER_RATE_LIMIT_*` | tuned for real traffic (schema defaults: 300 / 10 / 60 per 60 s) |
| `CLIENT_IP_HEADER` / `TRUSTED_PROXY_HOPS`                | see below                                                        |
| `S3_*`                                                   | optional, see [object storage](#object-storage)                  |
| `GOOGLE_*`, `GITHUB_*`                                   | optional OAuth credentials                                       |

`BETTER_AUTH_SECRET` signs sessions and encrypts stored OTPs. Rotating it signs
every user out. Use a different value in each environment.

The full list is in [Environment variables](../reference/environment-variables.md).

## Running behind a reverse proxy

**A reverse proxy is required.** Rate limits and the session's `ip_address` both
come from the client IP. Next.js 15 and later can't read it from the socket, so
the app reads a header. That header has to be one **only your proxy can set**. A
client that reaches the app directly can send any address it likes and get a
fresh rate-limit bucket each time. Don't publish the app port to the internet:
`docker-compose.yaml` binds it to `127.0.0.1` for that reason.

| Your proxy                                                                                                   | Configure                                                                               |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Sets a single-value header (Cloudflare `cf-connecting-ip`; nginx `proxy_set_header X-Real-IP $remote_addr;`) | `CLIENT_IP_HEADER` to that header. The last value is used                               |
| Only appends to `x-forwarded-for`                                                                            | `TRUSTED_PROXY_HOPS` = number of proxies and load balancers you run in front of the app |

With `x-forwarded-for`, the client is the entry `TRUSTED_PROXY_HOPS` places from
the **right**. Each proxy appends what it saw, and everything to the left of that
may have been written by the client. Here's an example with the client,
Cloudflare, a load balancer and the app:

```mermaid
flowchart LR
    C["Client"] --> CF["Cloudflare"]
    CF --> LB["Load balancer"]
    LB -->|"x-forwarded-for: CLIENT_IP, CLOUDFLARE_IP"| App
```

The app receives `x-forwarded-for: CLIENT_IP, CLOUDFLARE_IP`. Two proxies are
trusted, so set `TRUSTED_PROXY_HOPS=2`, which makes the client the second entry
from the right.

The same result is used by better-auth, so there is no separate list of proxy
addresses to configure.

If the configured header is missing, pages and actions are bucketed by a coarse
browser fingerprint, and everyone calling `/api/auth/*` shares one bucket per
path. "Everyone is rate limited on sign-in with Google" almost always means a
wrong header name or a proxy that doesn't set it.

The resolution logic and its tests are in `src/server/resolve-client-ip.ts` and
`src/server/get-ip.ts`.

## Object storage

Profile pictures are stored in an S3-compatible bucket. Without the `S3_*`
variables the upload control is hidden and nothing else changes.

1. Create a **private** bucket. The app serves the images itself, so it needs no
   public access and no CORS rules.
2. Create credentials that can put, get, list and delete objects in it.
3. Set `S3_BUCKET`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`.
4. For AWS S3, set `S3_REGION` and leave `S3_ENDPOINT` empty. For other services,
   set `S3_ENDPOINT`. Cloudflare R2 uses the region `auto`.

Objects are stored as `avatars/<user id>/<random>.webp`. Old files are deleted
when a picture is replaced or removed and when the account is deleted. That
cleanup is best effort: a failure is reported with the scope `avatar-cleanup` and
leaves an orphaned file.

## Health checks and probes

`GET /api/health` returns `200` when the database answers `select 1`, and `503`
otherwise, with no detail in the body. The image's `HEALTHCHECK` uses it. You can
use it for Kubernetes readiness and liveness probes or for load balancer checks.

It needs no authentication and isn't rate limited. It doesn't check Redis or SMTP.

## Scaling out

The app is stateless. Sessions live in Postgres, the rate-limit counters live
in Redis and pictures live in object storage. You can run several instances behind a load balancer, as long as:

- every instance has the same `BETTER_AUTH_SECRET`;
- they share one Redis (Upstash), so the limits are global;
- migrations run once per release, not once per instance.

The Next.js build cache and any ISR cache are per instance.

## Release and rollback

- Tag releases `vX.Y.Z` to get semver image tags from CI.
- Deploy by image tag or digest, not `latest`.
- To roll back, redeploy the previous image. That's only safe if your schema
  changes are backward compatible. See
  [safe schema changes](../guides/database-and-migrations.md#safe-schema-changes).

## First admin in production

Create your own account on the sign-up page, verify the email, then promote it in
the database:

```sql
UPDATE "users" SET role = 'admin' WHERE email = 'you@example.com';
```

`pnpm db:seed` is meant for development. It refuses to run with
`NODE_ENV=production` unless you set `SEED_ALLOW_PRODUCTION=true`.

## Post-deploy smoke test

```bash
curl -fsS https://app.example.com/api/health
curl -sI https://app.example.com/signin | grep -i -E 'content-security-policy|strict-transport'
```

You can also run the Playwright suite against the deployment with
`E2E_BASE_URL=https://staging.example.com pnpm test:e2e`. The auth spec reads OTPs
from Mailpit, so it only works against environments that deliver mail to Mailpit.

Go through the [production checklist](security.md#production-checklist) before you
launch.
