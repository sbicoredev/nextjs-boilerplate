# Routes and endpoints

## Pages

| Path                                | Group         | Access    | Notes                                                           |
| ----------------------------------- | ------------- | --------- | --------------------------------------------------------------- |
| `/`                                 | `(site)`      | public    | landing page                                                    |
| `/signin`                           | `(auth)`      | anonymous | signed-in users are redirected to `/`. Accepts `?callback-url=` |
| `/signup`                           | `(auth)`      | anonymous | redirected away when signed in                                  |
| `/verify-email`                     | `(auth)`      | anonymous | needs the `sign-up-email` cookie, else redirects to `/signup`   |
| `/forgot-password`                  | `(auth)`      | anonymous |                                                                 |
| `/reset-password`                   | `(auth)`      | anonymous | uses the `email-otp` cookie                                     |
| `/dashboard`                        | `(dashboard)` | signed in | overview (sample data)                                          |
| `/dashboard/notifications`          | `(dashboard)` | signed in | full notification list                                          |
| `/dashboard/settings/account`       | `(dashboard)` | signed in | profile, email change, delete account                           |
| `/dashboard/settings/security`      | `(dashboard)` | signed in | password, device sessions                                       |
| `/dashboard/settings/notification`  | `(dashboard)` | signed in | delivery preferences (see the note below)                       |
| `/dashboard/users`                  | `(dashboard)` | admin     | `?q=` email search, `?page=`; 404 for non-admins                |
| `/dashboard/permissions`            | `(dashboard)` | admin     | role and permission matrix; 404 for non-admins                  |

The notification settings page lives in the folder
`src/app/(dashboard)/dashboard/settings/notification/` (singular), which makes its
URL `/dashboard/settings/notification`. The sidebar, the settings menu and the
seed script all link to `/dashboard/settings/notifications` (plural), so those
links don't match the page folder yet.

Anonymous visitors who request `/dashboard/**` are redirected to
`/signin?callback-url=<original path and query>`. The original query string is
kept as one encoded parameter.

The route paths for the auth pages come from `AUTH_ROUTES` in
`src/shared/constants/auth.ts`. Where users land after an action is set in
`AUTH_REDIRECT_PATHS`:

| Event                    | Redirect to       |
| ------------------------ | ----------------- |
| after sign-in            | `/`               |
| after sign-out           | `/signin`         |
| after sign-up            | `/verify-email`   |
| after email verified     | `/signin`         |
| after requesting a reset | `/reset-password` |
| after password reset     | `/signin`         |

## Route handlers

| Method and path            | Purpose                                                                    |
| -------------------------- | -------------------------------------------------------------------------- |
| `GET`/`POST` `/api/auth/*` | better-auth HTTP API (sign-in, sign-up, OAuth callbacks, email OTP, admin) |
| `GET` `/api/health`        | Liveness and readiness probe                                               |

### `GET /api/health`

Checks the database with `select 1`.

```json
// 200
{ "status": "ok", "timestamp": "2026-12-12T10:00:00.000Z" }
// 503
{ "status": "error", "timestamp": "2026-12-12T10:00:00.000Z" }
```

No error detail is returned. The route needs no authentication and isn't rate
limited, so it stays reachable during startup and for container healthchecks. It
doesn't check Redis on purpose. The rate limiter fails closed on its own, and an
outage there shouldn't take the container out of rotation.

### `/api/auth/*`

better-auth handles these through `src/app/api/auth/[...all]/route.ts`. The
endpoints the app and its scripts use include `/api/auth/sign-up/email` (used by
`pnpm db:seed`), `/api/auth/callback/google` and `/api/auth/callback/github`.
better-auth's own rate limiter covers them, not the proxy.

## Metadata routes

| Path                    | Source                | Content                                                           |
| ----------------------- | --------------------- | ----------------------------------------------------------------- |
| `/sitemap.xml`          | `src/app/sitemap.ts`  | `/`, `/signin`, `/signup`                                         |
| `/robots.txt`           | `src/app/robots.ts`   | allows `/`, disallows `/dashboard` and `/api/`, links the sitemap |
| `/manifest.webmanifest` | `src/app/manifest.ts` | web app manifest from `siteConfig`                                |

To get a public page indexed, add it to `PUBLIC_PATHS` in `sitemap.ts`. The e2e
suite checks that every sitemap URL responds with a non-error status.

## Proxy behavior (`src/proxy.ts`)

The proxy runs on every request except those that start with `api`,
`_next/static`, `_next/image`, `favicon.ico`, `assets`, `sitemap.xml`,
`robots.txt`, `manifest`, `icon` or `.well-known`. It also skips prefetches and
server action requests (the `next-router-prefetch`, `next-action` and
`purpose: prefetch` headers).

For the requests it does handle, it:

1. works out the client IP;
2. applies the general rate limit when it's enabled (429 with `Retry-After`, or
   503 when the backend is down);
3. redirects signed-in users away from the auth pages (it only checks that the
   cookie exists);
4. redirects anonymous users from `/dashboard/**` to sign-in.

It never echoes request headers back in the response.
