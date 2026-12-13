# Security

What the template does for you, what you must configure, and how to report a
problem. To report a vulnerability privately, see [`SECURITY.md`](../../SECURITY.md).

## Built-in controls

| Area              | Control                                                                                                                                                                                                                         | Where                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Headers           | HSTS (2 years, `includeSubDomains`, `preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` denying camera, microphone and geolocation | `next.config.ts`                                    |
| CSP               | Static Content-Security-Policy, `frame-ancestors 'none'`, `object-src 'none'`                                                                                                                                                   | `next.config.ts`                                    |
| Information leaks | `poweredByHeader: false`; generic error pages; proxy never echoes request headers                                                                                                                                               | `next.config.ts`, `src/proxy.ts`                    |
| Rate limiting     | Proxy, server actions and better-auth endpoints, fail closed                                                                                                                                                                    | [Rate limiting](../architecture/rate-limiting.md)   |
| Client IP         | Read from a configured trusted header, never the spoofable left-most `x-forwarded-for` entry                                                                                                                                    | `src/server/resolve-client-ip.ts`                   |
| Authentication    | Email verification required, OTPs stored encrypted with attempt limits, scrypt password hashing                                                                                                                                 | `src/server/auth/better-auth.ts`                    |
| Sessions          | Database-backed, 7 days, secure cookies in production, other sessions revoked on password change or reset                                                                                                                       | `better-auth.ts`                                    |
| Sensitive actions | Email change needs codes from both addresses; account deletion needs the password or a fresh session                                                                                                                            | [Authentication](../architecture/authentication.md) |
| Authorization     | Layered guards, admin pages return 404, admin actions re-checked by better-auth, owner id in every query                                                                                                                        | [Authorization](../architecture/authorization.md)   |
| Input validation  | Zod on every server action; profile image must be empty or `http(s)`                                                                                                                                                            | `features/*/schemas.ts`                             |
| Open redirects    | `getSafeRedirectPath` allows only same-origin relative paths                                                                                                                                                                    | `src/shared/utils/safe-redirect.ts`                 |
| Flow cookies      | `sign-up-email` and `email-otp`: httpOnly, `SameSite=Lax`, `Secure` in production, 24 hours                                                                                                                                     | `src/features/auth/server/cookies.ts`               |
| Error handling    | Unexpected errors are masked as "Internal server error." and reported                                                                                                                                                           | `src/server/actions/client.ts`                      |
| Logging           | No inputs or results in action logs; email logs hold only message ids; no secrets                                                                                                                                               | `loggerMiddleware`, `send-email.ts`                 |
| Seeding           | `db:seed` refuses to run in production unless explicitly allowed                                                                                                                                                                | `scripts/seed.ts`                                   |
| Containers        | Non-root user, slim base image without build tools, `.env` and tests excluded from the image                                                                                                                                    | `Dockerfile`, `.dockerignore`                       |
| Supply chain      | Trivy gate on fixable HIGH/CRITICAL findings, `pnpm audit`, Dependabot, scanner action pinned by SHA                                                                                                                            | [CI/CD](ci-cd.md)                                   |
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

Why it is not stricter:

- `'unsafe-inline'` for scripts: Next.js emits inline bootstrap scripts.
- `img-src https:`: a user's profile picture can be any `https` URL, for example a
  Google or GitHub avatar.
- Static, not nonce-based: a nonce must be generated per request, which forces
  every page to render dynamically and turns off static optimisation for the public
  pages. The template keeps static pages.

### Add a third-party origin

Analytics, error trackers, embeds and CDNs must be listed in the matching
directive, or the browser blocks them:

```ts
"connect-src 'self' https://o123.ingest.sentry.io",
"script-src 'self' 'unsafe-inline' https://plausible.io",
```

Check the browser console for CSP violations after adding any external resource.

### Tighten it

Follow the
[Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy):

1. **Nonces**: generate a nonce per request in `src/proxy.ts`, put it in the CSP
   (`script-src 'self' 'nonce-...' 'strict-dynamic'`) and drop `'unsafe-inline'`
   for scripts. Cost: all pages become dynamic.
2. **Subresource Integrity** (experimental in Next.js): a hash-based policy that
   keeps static rendering. Check its current status before relying on it.
3. Narrow `img-src` if you control where avatars come from.

The e2e smoke test asserts that the CSP contains `frame-ancestors 'none'`, so a
config change that drops the header is caught.

## HSTS

The header sets `max-age=63072000; includeSubDomains; preload`. Browsers that see
it refuse plain HTTP for your domain and **all its subdomains** for two years.
Make sure everything under the domain serves HTTPS before deploying, and read the
requirements before submitting the domain to the HSTS preload list.

## Production checklist

Before launch:

**Secrets and configuration**

- [ ] `BETTER_AUTH_SECRET` is a unique random value for this environment
- [ ] `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` use the final `https` origin
- [ ] The image was built with the production `NEXT_PUBLIC_APP_URL` and
      `NEXT_PUBLIC_APP_NAME`
- [ ] No secrets in the image, repository, CI logs or `.env` files committed to git
- [ ] `NODE_ENV=production`

**Network and proxy**

- [ ] HTTPS everywhere, including subdomains if HSTS `includeSubDomains` applies
- [ ] `CLIENT_IP_HEADER` points at a header **only your proxy** sets, or
      `TRUSTED_PROXY_HOPS` matches your real proxy count
- [ ] `TRUSTED_PROXIES` set if you rely on `x-forwarded-for`
- [ ] Verified with a request from a different IP that limits apply per client,
      not to a shared `anonymous` bucket
- [ ] The database is not reachable from the internet

**Rate limiting**

- [ ] `RATE_LIMIT_ENABLED` is on (default in production) with Upstash credentials
- [ ] Limits tuned (`RATE_LIMIT_*`, `AUTH_RATE_LIMIT_*`); schema defaults are 5 per
      60 s
- [ ] You decided on `FAIL_MODE` (`src/server/rate-limit/check.ts`) knowingly

**Accounts and email**

- [ ] `pnpm db:seed` was **not** run; no `admin@example.com` account exists
- [ ] First admin created through sign-up and promoted with SQL
- [ ] SMTP uses TLS (`starttls` or `implicit`), never `none`
- [ ] SPF, DKIM and DMARC set for the `EMAIL_FROM` domain
- [ ] OAuth redirect URIs registered for the production origin only
- [ ] Decide whether open sign-up is right: `enableSignUp` in
      `src/configs/auth-config.ts`

**Operations**

- [ ] Migrations run as a job before each deploy
- [ ] `/api/health` wired to your load balancer or orchestrator
- [ ] Logs collected; an error tracker plugged into
      [`reportError`](observability.md#error-reporting)
- [ ] Backups for Postgres, and a restore you have tried
- [ ] Dependabot PRs and the Trivy gate are being acted on
- [ ] Template leftovers replaced: `site-config.ts` author and links, demo
      dashboard data, logos and icons in `public/`

## Hardening ideas beyond the template

- Nonce-based CSP (above).
- Two-factor authentication or passkeys through better-auth plugins.
- Account lockout or CAPTCHA on repeated sign-in failures.
- Audit log for admin actions.
- Per-IP limits at the edge (CDN or WAF) in addition to the app's limits.
- Pin and review GitHub Actions by SHA across the whole workflow.

## Supported versions

Only the latest commit on `main` receives security fixes (see `SECURITY.md`).
