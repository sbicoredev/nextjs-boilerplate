# Security

What the template does for you, what you have to configure, and how to report a
problem. To report a vulnerability privately, see
[`SECURITY.md`](../../SECURITY.md).

## Built-in controls

| Area              | Control                                                                                                                                                                                                                         | Where                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Headers           | HSTS (2 years, `includeSubDomains`, `preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` denying camera, microphone and geolocation | `next.config.ts`                                    |
| CSP               | Static Content-Security-Policy, `frame-ancestors 'none'`, `object-src 'none'`                                                                                                                                                   | `next.config.ts`                                    |
| Information leaks | `poweredByHeader: false`; generic error pages; the proxy never echoes request headers                                                                                                                                           | `next.config.ts`, `src/proxy.ts`                    |
| Auth HTTP API     | Only the endpoints the browser calls are exposed; the rest answer 404, so requests can't skip the app's validation and authorization                                                                                            | `src/server/auth/http-surface.ts`                   |
| Rate limiting     | Proxy (prefetches and Server Actions included), server actions and `/api/auth/*`, fail closed                                                                                                                                   | [Rate limiting](../architecture/rate-limiting.md)   |
| Client IP         | One resolver, reading a configured header from your reverse proxy, never the spoofable left-most `x-forwarded-for` entry                                                                                                        | `src/server/get-ip.ts`                              |
| Authentication    | Email verification required, OTPs stored encrypted with attempt limits, scrypt password hashing; mail is sent after the response, so timing doesn't reveal accounts                                                             | `src/server/auth/better-auth.ts`                    |
| Sessions          | Database-backed, 7 days, secure cookies in production, other sessions revoked on password change or reset                                                                                                                       | `better-auth.ts`                                    |
| Session tokens    | Never sent to page scripts: removed from `get-session`, left out of page data, devices are revoked by id                                                                                                                        | `http-surface.ts`, `session-service.ts`             |
| Sensitive actions | Email change needs codes from both addresses; account deletion needs the password or a fresh session                                                                                                                            | [Authentication](../architecture/authentication.md) |
| Authorization     | Layered guards, admin pages return 404, admin actions re-checked by better-auth, owner id in every query                                                                                                                        | [Authorization](../architecture/authorization.md)   |
| Input validation  | Zod on every server action                                                                                                                                                                                                      | `features/*/schemas.ts`                             |
| Uploads           | Type read from the bytes (PNG, JPEG, WebP), size and pixel limits, re-encoded without metadata, private bucket, served only to signed-in users                                                                                  | `src/server/storage/avatars.ts`                     |
| Open redirects    | `getSafeRedirectPath` allows only same-origin relative paths                                                                                                                                                                    | `src/shared/utils/safe-redirect.ts`                 |
| Flow cookies      | `sign-up-email` and `email-otp`: httpOnly, `SameSite=Lax`, `Secure` in production, 24 hours                                                                                                                                     | `src/features/auth/server/cookies.ts`               |
| Error handling    | Unexpected errors are hidden behind "Internal server error." and reported                                                                                                                                                       | `src/server/actions/client.ts`                      |
| Logging           | No inputs or results in action logs; email logs hold only message ids; no secrets                                                                                                                                               | `loggerMiddleware`, `send-email.ts`                 |
| Seeding           | `db:seed` has no default password and refuses to run in production unless you explicitly allow it                                                                                                                               | `scripts/seed.ts`                                   |
| Containers        | Non-root user, slim base image without build tools, `.env` and tests excluded from the image                                                                                                                                    | `Dockerfile`, `.dockerignore`                       |
| Supply chain      | Trivy gate on fixable HIGH/CRITICAL findings, `pnpm audit`, Dependabot, GitHub Actions pinned by commit SHA                                                                                                                     | [CI/CD](ci-cd.md)                                   |
| Indexing          | `/dashboard` and `/api/` disallowed in `robots.txt`                                                                                                                                                                             | `src/app/robots.ts`                                 |

## Content-Security-Policy

The CSP is a **static** header in `next.config.ts`:

```
default-src 'self';
script-src 'self' 'unsafe-inline'            (+ 'unsafe-eval' in development)
style-src 'self' 'unsafe-inline'
img-src 'self' blob: data: https:
font-src 'self' data:
connect-src 'self'
object-src 'none'
base-uri 'self'
form-action 'self'
frame-ancestors 'none'
```

Here's why it isn't stricter:

- `'unsafe-inline'` for scripts: Next.js emits inline bootstrap scripts.
- `img-src https:`: Google and GitHub profile pictures are `https` URLs on their
  own hosts. Uploaded pictures are served by the app itself.
- Static instead of nonce-based: a nonce has to be generated for every request,
  which forces every page to render dynamically and turns off static
  optimization for the public pages. The template keeps those pages static.

### Add a third-party origin

Analytics, error trackers, embeds and CDNs have to be listed in the matching
directive, or the browser blocks them:

```ts
"connect-src 'self' https://o123.ingest.sentry.io",
"script-src 'self' 'unsafe-inline' https://plausible.io",
```

After adding any external resource, check the browser console for CSP violations.

### Tighten it

Follow the
[Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy):

1. **Nonces**: generate a nonce per request in `src/proxy.ts`, put it in the CSP
   (`script-src 'self' 'nonce-...' 'strict-dynamic'`) and drop `'unsafe-inline'`
   for scripts. The cost is that every page becomes dynamic.
2. **Subresource Integrity** (experimental in Next.js): a hash-based policy that
   keeps static rendering. Check its current status before you rely on it.
3. Narrow `img-src` to your OAuth providers' image hosts.

The e2e smoke test asserts that the CSP contains `frame-ancestors 'none'`, so a
config change that drops the header gets caught.

## HSTS

The header is `max-age=63072000; includeSubDomains; preload`. Once a browser has
seen it, it refuses plain HTTP for your domain and **all its subdomains** for two
years. Make sure everything under the domain serves HTTPS before you deploy, and
read the requirements before you submit the domain to the HSTS preload list.

## Production checklist

Before launch:

**Secrets and configuration**

- [ ] `BETTER_AUTH_SECRET` is a unique random value for this environment
- [ ] `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` use the final `https` origin
- [ ] The image was built with the production `NEXT_PUBLIC_APP_URL` and
      `NEXT_PUBLIC_APP_NAME`
- [ ] No secrets in the image, the repository, CI logs or `.env` files committed
      to git
- [ ] `NODE_ENV=production`

**Network and proxy**

- [ ] HTTPS everywhere, including subdomains if HSTS `includeSubDomains` applies
- [ ] A reverse proxy is in front of the app, and the app port isn't reachable
      around it
- [ ] `CLIENT_IP_HEADER` points at a header **only your proxy** sets, or
      `TRUSTED_PROXY_HOPS` matches your real proxy count
- [ ] You've verified with a request from a different IP that limits apply per
      client, not to a shared `anonymous` bucket
- [ ] The database isn't reachable from the internet

**Rate limiting**

- [ ] `RATE_LIMIT_ENABLED` is on (the default in production) and Upstash
      credentials are set
- [ ] Limits are tuned (`RATE_LIMIT_*`, `AUTH_RATE_LIMIT_*`, `USER_RATE_LIMIT_*`);
      the schema defaults are 300 / 10 / 60 per 60 s
- [ ] You've chosen `FAIL_MODE` (`src/server/rate-limit/check.ts`) on purpose

**Accounts and email**

- [ ] `pnpm db:seed` was **not** run, and no `admin@example.com` account exists
- [ ] The first admin was created through sign-up and promoted with SQL
- [ ] SMTP uses TLS (`starttls` or `implicit`), never `none`
- [ ] SPF, DKIM and DMARC are set for the `EMAIL_FROM` domain
- [ ] OAuth redirect URIs are registered for the production origin only
- [ ] You've decided whether open sign-up is right for you: `enableSignUp` in
      `src/configs/auth-config.ts`

**Operations**

- [ ] The picture bucket is private, and its credentials can reach only that
      bucket
- [ ] Migrations run as a job before each deploy
- [ ] `/api/health` is wired to your load balancer or orchestrator
- [ ] Logs are collected, and an error tracker is plugged into
      [`reportError`](observability.md#error-reporting)
- [ ] Postgres is backed up, and you've tried a restore
- [ ] Someone acts on Dependabot PRs and the Trivy gate
- [ ] Template leftovers are replaced: the `site-config.ts` author and links, the
      demo dashboard data, and the logos and icons in `public/`

## Hardening ideas beyond the template

- A nonce-based CSP (see above).
- Two-factor authentication or passkeys through better-auth plugins.
- Account lockout or a CAPTCHA after repeated sign-in failures.
- An audit log for admin actions.
- Per-IP limits at the edge (a CDN or WAF) on top of the app's own limits.
- Request IDs in the logs, to connect one request's lines.

## Supported versions

Only the latest commit on `main` gets security fixes (see `SECURITY.md`).
