# Rate limiting

Rate limiting protects against credential stuffing, OTP guessing and scraping.
It uses [Upstash Ratelimit](https://github.com/upstash/ratelimit-js) with a
sliding window, backed by Redis so limits hold across instances.

## Three layers

| Layer                 | Covers                                                       | Key                             | Limit                                             | Code                                                       |
| --------------------- | ------------------------------------------------------------ | ------------------------------- | ------------------------------------------------- | ---------------------------------------------------------- |
| Proxy                 | page requests (not `/api`, assets, prefetch, server actions) | client IP                       | `RATE_LIMIT_MAX` per `RATE_LIMIT_TTL` s           | `src/proxy.ts`                                             |
| Server actions        | every action, by client                                      | IP, or user id + action name    | general, auth, or per-user                        | `src/server/actions/middleware/rate-limit.ts`, `client.ts` |
| better-auth endpoints | `/api/auth/*`                                                | better-auth's key (IP and path) | `AUTH_RATE_LIMIT_MAX` per `AUTH_RATE_LIMIT_TTL` s | `rateLimit` in `src/server/auth/better-auth.ts`            |

The proxy matcher excludes `/api`, so the third layer is what protects the
better-auth HTTP endpoints. better-auth's own limiter defaults to in-process
memory, which is useless with more than one instance, so
`src/server/rate-limit/better-auth-storage.ts` points it at the same Redis using
an atomic fixed-window counter (a single Lua script that increments and sets the
expiry together, so a crash cannot leave a counter without a TTL).
`/get-session` is exempt because clients poll it.

better-auth's limiter is enabled in every environment when `RATE_LIMIT_ENABLED`
is true (it is production-only by default).

## Limits

| Policy      | Used by                                         | Variables                                    | Schema default    |
| ----------- | ----------------------------------------------- | -------------------------------------------- | ----------------- |
| General     | proxy, `rateLimitedPublicAction`                | `RATE_LIMIT_TTL`, `RATE_LIMIT_MAX`           | 5 requests / 60 s |
| Auth routes | `authRoutesActionClient`, better-auth endpoints | `AUTH_RATE_LIMIT_TTL`, `AUTH_RATE_LIMIT_MAX` | 5 requests / 60 s |
| Per user    | `rateLimitedAuthenticatedAction`                | reuses `RATE_LIMIT_TTL` and `RATE_LIMIT_MAX` | 5 requests / 60 s |

`.env.example` relaxes these to 30 requests per 10 s for development. The schema
defaults are strict; tune them for real traffic. The proxy runs on every page
navigation, so a limit of 5 per minute is too low for an app people browse.

Policies are defined in `src/server/rate-limit/policies.ts`. The limiters are
created lazily on first use. `next build` and the Docker build run with
`SKIP_ENV_VALIDATION=1`, where t3-env does not apply schema defaults, so reading
`RATE_LIMIT_*` at import time would crash page-data collection.

## Enabling and disabling

`RATE_LIMIT_ENABLED` is the master switch. It defaults to **true in production
and false elsewhere**, so a forgotten variable cannot silently disable limiting
in a real deployment. When it is on, `UPSTASH_REDIS_REST_URL` and
`UPSTASH_REDIS_REST_TOKEN` are required; the app refuses to boot without them.

| Environment   | Backend                                                              |
| ------------- | -------------------------------------------------------------------- |
| Local         | Valkey container behind `redis-http-proxy` (`http://localhost:8079`) |
| Production    | Upstash Redis REST URL and token                                     |
| CI end-to-end | disabled (`RATE_LIMIT_ENABLED=false`)                                |

`@upstash/ratelimit` speaks Upstash's REST API, not the Redis protocol, which is
why the compose file includes the REST shim.

## Fail mode

One constant decides what happens when Redis is unreachable:
`FAIL_MODE` in `src/server/rate-limit/check.ts`, currently `"closed"`.

| Surface        | Fail closed (default)          | Fail open         |
| -------------- | ------------------------------ | ----------------- |
| Proxy          | HTTP 503 `Service Unavailable` | request continues |
| Server actions | "Too many requests" error      | action continues  |
| better-auth    | request rejected               | request allowed   |

Every failure is reported through `reportError` with scope `rate-limit`.
Closed is the safer default because the risk of unmetered abuse during an outage
usually outweighs a brief error for legitimate users. Change the constant if
your product prefers availability.

`checkRateLimit(limiter, identifier)` returns a discriminated union:
`{ ok: true }`, `{ ok: false, reason: "rate_limited" }` or
`{ ok: false, reason: "backend_unavailable" }`.

When the proxy rejects a request it responds with HTTP 429 and the headers
`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` and
`Retry-After`.

## Client IP resolution

Limits are keyed by IP, so the IP must come from something clients cannot forge.
Next.js 15 and later have no `request.ip`; the app reads a header.

- `src/server/resolve-client-ip.ts` is the pure, unit-tested logic.
- `src/server/get-ip.ts` wraps it with the environment configuration
  (`resolveIp(headers)` and `getIP()` for server actions).

| Your setup                                                                          | Configure                                                    |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Proxy sets a single-value header (Cloudflare `cf-connecting-ip`, nginx `X-Real-IP`) | `CLIENT_IP_HEADER=<that header>`. The last value is used     |
| Only `x-forwarded-for` (default)                                                    | `TRUSTED_PROXY_HOPS=<number of proxies you run>` (default 1) |
| Relying on `x-forwarded-for` and better-auth                                        | also set `TRUSTED_PROXIES=<comma separated IPs/CIDRs>`       |

With `x-forwarded-for`, each trusted proxy appends the address it saw on the
right. The client is therefore the entry `TRUSTED_PROXY_HOPS` places from the
**right**; entries to the left may have been written by the client. Taking the
left-most entry would let anyone choose their own bucket by adding a header.

If the configured header is missing, the request is counted in one shared
`anonymous` bucket. Symptom: "everyone is rate limited together". The usual cause
is a wrong header name or a proxy that does not set it.

The same header configuration feeds better-auth (`advanced.ipAddress`), so the
IP stored on each session matches the one used for limiting.

## Testing

`check.test.ts`, `better-auth-storage.test.ts` and `resolve-client-ip.test.ts`
cover the fail mode, the Redis adapter and the IP logic. See [Testing](../guides/testing.md).
