# Rate limiting

Rate limiting protects against credential stuffing, OTP guessing and scraping.
It uses [Upstash Ratelimit](https://github.com/upstash/ratelimit-js) with a
sliding window, and Redis holds the counters so the limits apply across
instances.

## Three layers

| Layer                 | Covers                                                       | Key                             | Limit                                             | Code                                                       |
| --------------------- | ------------------------------------------------------------ | ------------------------------- | ------------------------------------------------- | ---------------------------------------------------------- |
| Proxy                 | page requests (not `/api`, assets, prefetch, server actions) | client IP                       | `RATE_LIMIT_MAX` per `RATE_LIMIT_TTL` s           | `src/proxy.ts`                                             |
| Server actions        | every action, by client                                      | IP, or user id + action name    | general, auth, or per-user                        | `src/server/actions/middleware/rate-limit.ts`, `client.ts` |
| better-auth endpoints | `/api/auth/*`                                                | better-auth's key (IP and path) | `AUTH_RATE_LIMIT_MAX` per `AUTH_RATE_LIMIT_TTL` s | `rateLimit` in `src/server/auth/better-auth.ts`            |

The proxy matcher skips `/api`, so the third layer is what protects the
better-auth HTTP endpoints. better-auth's own limiter keeps its counters in
process memory by default. That's useless once you run more than one instance,
so `src/server/rate-limit/better-auth-storage.ts` points it at the same Redis.
It uses an atomic fixed-window counter: a single Lua script increments the
counter and sets its expiry together, so a crash can't leave a counter without a
TTL. `/get-session` is exempt, because clients poll it.

better-auth's limiter is on in every environment whenever `RATE_LIMIT_ENABLED` is
true. On its own, better-auth only enables it in production.

## Limits

| Policy      | Used by                                         | Variables                                    | Schema default    |
| ----------- | ----------------------------------------------- | -------------------------------------------- | ----------------- |
| General     | proxy, `rateLimitedPublicAction`                | `RATE_LIMIT_TTL`, `RATE_LIMIT_MAX`           | 5 requests / 60 s |
| Auth routes | `authRoutesActionClient`, better-auth endpoints | `AUTH_RATE_LIMIT_TTL`, `AUTH_RATE_LIMIT_MAX` | 5 requests / 60 s |
| Per user    | `rateLimitedAuthenticatedAction`                | reuses `RATE_LIMIT_TTL` and `RATE_LIMIT_MAX` | 5 requests / 60 s |

`.env.example` loosens these to 30 requests per 10 s for development. The
defaults in the schema are strict, so tune them for your real traffic. The proxy
runs on every page navigation, and 5 requests a minute is far too low for an app
people actually browse.

The policies are defined in `src/server/rate-limit/policies.ts`, and the
limiters are created lazily the first time they're used. `next build` and the
Docker build run with `SKIP_ENV_VALIDATION=1`, and in that mode t3-env doesn't
apply schema defaults. Reading `RATE_LIMIT_*` at import time would crash the
page-data collection step.

## Enabling and disabling

`RATE_LIMIT_ENABLED` is the master switch. It defaults to **true in production
and false everywhere else**, so a forgotten variable can't quietly turn limiting
off in a real deployment. When it's on, `UPSTASH_REDIS_REST_URL` and
`UPSTASH_REDIS_REST_TOKEN` are required, and the app won't boot without them.
(`.env.example` sets it to `true` explicitly, so rate limiting also runs locally
against Valkey.)

| Environment   | Backend                                                              |
| ------------- | -------------------------------------------------------------------- |
| Local         | Valkey container behind `redis-http-proxy` (`http://localhost:8079`) |
| Production    | Upstash Redis REST URL and token                                     |
| CI end-to-end | disabled (`RATE_LIMIT_ENABLED=false`)                                |

`@upstash/ratelimit` speaks Upstash's REST API, not the Redis protocol. That's
why the compose file includes the REST shim.

## Fail mode

One constant decides what happens when Redis can't be reached: `FAIL_MODE` in
`src/server/rate-limit/check.ts`, which is currently `"closed"`.

```mermaid
flowchart TD
    Req["Request or action"] --> Check["checkRateLimit(limiter, identifier)"]
    Check -->|"under the limit"| Ok["ok: true<br/>the request continues"]
    Check -->|"over the limit"| RL["reason: rate_limited<br/>proxy: 429, action: ActionError"]
    Check -->|"the Redis call throws"| Rep["reportError<br/>scope: rate-limit"]
    Rep -->|"FAIL_MODE = closed (default)"| BU["reason: backend_unavailable<br/>proxy: 503, action: ActionError"]
    Rep -->|"FAIL_MODE = open"| Ok
```

| Surface        | Fail closed (default)          | Fail open         |
| -------------- | ------------------------------ | ----------------- |
| Proxy          | HTTP 503 `Service Unavailable` | request continues |
| Server actions | "Too many requests" error      | action continues  |
| better-auth    | request rejected               | request allowed   |

Every failure is reported through `reportError` with the scope `rate-limit`.
Closed is the safer default, because the risk of unmetered abuse during an outage
usually outweighs a short error for legitimate users. Change the constant if your
product would rather stay available.

`checkRateLimit(limiter, identifier)` returns a discriminated union:
`{ ok: true }`, `{ ok: false, reason: "rate_limited" }` or
`{ ok: false, reason: "backend_unavailable" }`.

When the proxy rejects a request, it responds with HTTP 429 and the headers
`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` and
`Retry-After`.

## Client IP resolution

Limits are keyed by IP, so the IP has to come from something clients can't forge.
Next.js 15 and later have no `request.ip`, so the app reads a header.

- `src/server/resolve-client-ip.ts` is the pure, unit-tested logic.
- `src/server/get-ip.ts` wraps it with the environment configuration
  (`resolveIp(headers)`, and `getIP()` for server actions).

| Your setup                                                                          | Configure                                                    |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Proxy sets a single-value header (Cloudflare `cf-connecting-ip`, nginx `X-Real-IP`) | `CLIENT_IP_HEADER=<that header>`. The last value is used     |
| Only `x-forwarded-for` (default)                                                    | `TRUSTED_PROXY_HOPS=<number of proxies you run>` (default 1) |
| Relying on `x-forwarded-for` and better-auth                                        | also set `TRUSTED_PROXIES=<comma separated IPs/CIDRs>`       |

With `x-forwarded-for`, every trusted proxy appends the address it saw on the
right. So the client is the entry `TRUSTED_PROXY_HOPS` places from the
**right**, and anything to its left may have been written by the client. If the
code took the left-most entry, anyone could choose their own bucket just by
adding a header.

If the configured header is missing, the request is counted in one shared
`anonymous` bucket. The symptom is "everyone is rate limited together", and the
usual cause is a wrong header name or a proxy that doesn't set it.

The same header settings feed better-auth (`advanced.ipAddress`), so the IP
stored on each session matches the one used for limiting.

## Testing

`check.test.ts`, `better-auth-storage.test.ts` and `resolve-client-ip.test.ts`
cover the fail mode, the Redis adapter and the IP logic. See
[Testing](../guides/testing.md).
