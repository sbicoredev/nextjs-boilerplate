# Routes and endpoints

## Pages

| Path                                | Group         | Access    | Notes                                                            |
| ----------------------------------- | ------------- | --------- | ---------------------------------------------------------------- |
| `/`                                 | `(site)`      | public    | landing page                                                     |
| `/signin`                           | `(auth)`      | anonymous | with a valid session, redirects to `/`. Accepts `?callback-url=` |
| `/signup`                           | `(auth)`      | anonymous | with a valid session, redirects to `/`                           |
| `/verify-email`                     | `(auth)`      | anonymous | needs the `sign-up-email` cookie, else redirects to `/signup`    |
| `/forgot-password`                  | `(auth)`      | anonymous |                                                                  |
| `/reset-password`                   | `(auth)`      | anonymous | uses the `email-otp` cookie                                      |
| `/dashboard`                        | `(dashboard)` | signed in | overview (sample data)                                           |
| `/dashboard/notifications`          | `(dashboard)` | signed in | full notification list                                           |
| `/dashboard/settings/account`       | `(dashboard)` | signed in | profile, email change, delete account                            |
| `/dashboard/settings/security`      | `(dashboard)` | signed in | password, device sessions                                        |
| `/dashboard/settings/notifications` | `(dashboard)` | signed in | delivery preferences                                             |
| `/dashboard/users`                  | `(dashboard)` | admin     | `?q=` email search, `?page=`; 404 for non-admins                 |
| `/dashboard/permissions`            | `(dashboard)` | admin     | role and permission matrix; 404 for non-admins                   |

The other auth pages also open for signed-in users, so "Forgot password?" works
from the delete-account dialog.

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

| Method and path                      | Purpose                                    |
| ------------------------------------ | ------------------------------------------ |
| `GET`/`POST` `/api/auth/*`           | the parts of better-auth the browser needs |
| `GET` `/api/avatars/[userId]/[file]` | a stored profile picture                   |
| `GET` `/api/health`                  | liveness and readiness probe               |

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

`src/app/api/auth/[...all]/route.ts` forwards only the endpoints listed in
[Authentication](../architecture/authentication.md#what-is-exposed-over-http)
(session, social sign-in and its callbacks, the error page and sign-out). Every
other path answers 404. better-auth's own rate limiter covers them, not the
proxy.

### `GET /api/avatars/[userId]/[file]`

Needs a session (401 otherwise) and answers 404 for anything that isn't a stored
picture. The file name changes on every upload, so the response is cached
privately for a year. See
[Deployment](../operations/deployment.md#object-storage).

## Metadata routes

| Path                    | Source                | Content                                                           |
| ----------------------- | --------------------- | ----------------------------------------------------------------- |
| `/sitemap.xml`          | `src/app/sitemap.ts`  | `/`, `/signin`, `/signup`                                         |
| `/robots.txt`           | `src/app/robots.ts`   | allows `/`, disallows `/dashboard` and `/api/`, links the sitemap |
| `/manifest.webmanifest` | `src/app/manifest.ts` | web app manifest from `siteConfig`                                |

To get a public page indexed, add it to `PUBLIC_PATHS` in `sitemap.ts`. The e2e
suite checks that every sitemap URL responds with a non-error status.

## Proxy behavior (`src/proxy.ts`)

The proxy runs on every path except:

- `/api` and `/_next`;
- `/assets/*` and `/.well-known/*`;
- anything with a file extension, such as `favicon.ico`, `robots.txt` or
  `sitemap.xml`.

It also runs on prefetches and Server Action requests. The headers that mark
those can be sent by any client, so they don't skip the rate limit.

For the requests it does handle, it:

1. works out the client IP;
2. applies the general rate limit when it's enabled (429 with `Retry-After`, or
   503 when the backend is down);
3. redirects anonymous `GET` and `HEAD` requests for `/dashboard/**` to sign-in
   (it only checks that the session cookie exists).

It doesn't redirect signed-in users away from the auth pages. A cookie can
outlive its session, so the sign-in and sign-up pages check the database
themselves.

It never echoes request headers back in the response.
