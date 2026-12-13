# Deployment

The recommended artifact is the Docker image produced by the repository's
`Dockerfile`. This page covers what a production environment needs, regardless of
where it runs (a VM, Kubernetes, ECS, Fly, Render and so on).

## What you need

| Component       | Requirement                                                                               |
| --------------- | ----------------------------------------------------------------------------------------- |
| App runtime     | The `runner` image, or Node >= 26.15 running the standalone build                         |
| PostgreSQL      | Reachable through `DB_URL`; managed Postgres is fine                                      |
| Redis (Upstash) | An Upstash Redis REST URL and token, because rate limiting is on by default in production |
| SMTP            | A transactional email provider                                                            |
| HTTPS           | Terminated by your proxy or platform. HSTS and secure cookies assume it                   |
| Migration job   | The `migrator` image, run before each deploy                                              |

## Deploy steps

1. **Build** the image with the production `NEXT_PUBLIC_*` values (they are baked
   in):

   ```bash
   docker build \
     --build-arg NEXT_PUBLIC_APP_URL=https://app.example.com \
     --build-arg NEXT_PUBLIC_APP_NAME="My App" \
     -t my-app .
   ```

   Or pull the image CI published to GHCR. No secrets are needed at build time.
2. **Migrate** the database with the migrator image. See
   [Docker](docker.md#migrations).
3. **Start** the app container with the environment below.
4. **Verify** `GET /api/health` returns `200`, then sign up and check that a
   verification email arrives.

## Production environment

Set these in your platform's secret store, never in the image:

| Variable                                                      | Value                                                            |
| ------------------------------------------------------------- | ---------------------------------------------------------------- |
| `NODE_ENV`                                                    | `production` (set by the image)                                  |
| `DB_URL`                                                      | production connection string, with SSL if your provider needs it |
| `BETTER_AUTH_URL`                                             | the public base URL, `https://...`                               |
| `BETTER_AUTH_SECRET`                                          | a unique random value: `openssl rand -base64 32`                 |
| `SMTP_SERVER_*`, `EMAIL_FROM`                                 | your provider. Use port 587 (`starttls`) or 465 (`implicit`)     |
| `UPSTASH_REDIS_REST_URL`, `_TOKEN`                            | from the Upstash console                                         |
| `RATE_LIMIT_TTL`, `RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_*`       | tuned for real traffic (schema defaults are 5 per 60 s)          |
| `CLIENT_IP_HEADER` / `TRUSTED_PROXY_HOPS` / `TRUSTED_PROXIES` | see below                                                        |
| `GOOGLE_*`, `GITHUB_*`                                        | optional OAuth credentials                                       |

`BETTER_AUTH_SECRET` signs sessions and encrypts stored OTPs. Rotating it signs
every user out. Use a different value per environment.

Full list: [Environment variables](../reference/environment-variables.md).

## Running behind a reverse proxy

Rate limits and the session's `ip_address` come from the client IP. Next.js 15
and later cannot read it from the socket, so the app reads a header, and that
header must be one **only your proxy can set**. A header a client can send freely
lets it pick its own rate-limit bucket.

| Your proxy                                                                                                   | Configure                                                                               |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Sets a single-value header (Cloudflare `cf-connecting-ip`; nginx `proxy_set_header X-Real-IP $remote_addr;`) | `CLIENT_IP_HEADER` to that header. The last value is used                               |
| Only appends to `x-forwarded-for`                                                                            | `TRUSTED_PROXY_HOPS` = number of proxies and load balancers you run in front of the app |
| Chain with `x-forwarded-for` and you use better-auth's limiter                                               | also `TRUSTED_PROXIES` with the proxies' IPs or CIDRs                                   |

For `x-forwarded-for` the client is the entry `TRUSTED_PROXY_HOPS` places from
the **right**: each proxy appends what it saw, and everything to its left may have
been written by the client. Example: with client, Cloudflare, load balancer, app,
the app receives `x-forwarded-for: <client>, <cloudflare ip>`. There are two
trusted proxies, so set `TRUSTED_PROXY_HOPS=2` and the client is the second entry
from the right.

better-auth skips multi-value headers such as a chained `x-forwarded-for` unless it
is told which proxies to trust, so set `TRUSTED_PROXIES` when you rely on that
header; otherwise better-auth's own limiter and the session IP may not see a
client address.

If the configured header is missing, requests share a single `anonymous` bucket.
"Everyone is rate limited together" almost always means a wrong header name or a
proxy that does not set it.

Resolution logic and tests: `src/server/resolve-client-ip.ts`.

## Health checks and probes

`GET /api/health` returns `200` when the database answers `select 1` and `503`
otherwise, with no detail in the body. The image's `HEALTHCHECK` uses it. Use it
for Kubernetes readiness and liveness probes or load balancer checks.

It requires no authentication and is not rate limited. It does not check Redis or
SMTP.

## Scaling out

The app is stateless: sessions live in Postgres and rate-limit counters in Redis.
You can run several instances behind a load balancer. Requirements:

- the same `BETTER_AUTH_SECRET` everywhere;
- a shared Redis (Upstash) so limits are global;
- migrations run once per release, not once per instance.

The Next.js build cache and any ISR cache are per instance.

## Release and rollback

- Tag releases `vX.Y.Z` to get semver image tags from CI.
- Deploy by image tag or digest, not `latest`.
- Roll back by redeploying the previous image. Schema changes must be backward
  compatible for that to be safe: see
  [safe schema changes](../guides/database-and-migrations.md#safe-schema-changes).

## First admin in production

Do not run `pnpm db:seed` against production; it creates a public, well-known
password. Create the account through the sign-up page and verify the email, then
promote it in the database:

```sql
UPDATE "user" SET role = 'admin' WHERE email = 'you@example.com';
```

## Post-deploy smoke test

```bash
curl -fsS https://app.example.com/api/health
curl -sI https://app.example.com/signin | grep -i -E 'content-security-policy|strict-transport'
```

You can also run the Playwright suite against the deployment:
`E2E_BASE_URL=https://staging.example.com pnpm test:e2e`. The auth spec reads OTPs
from Mailpit, so it only works against environments that deliver to Mailpit.

Go through the [production checklist](security.md#production-checklist) before
launch.
