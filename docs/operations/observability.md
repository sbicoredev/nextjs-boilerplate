# Observability

The template doesn't bundle a monitoring vendor. It gives you single hook points,
so adding one takes a few minutes.

## Error reporting

`reportError(error, context?)` in `src/shared/lib/error-reporter.ts` is the one
entry point for errors. These places call it:

| Caller                                                       | Context added                                                  |
| ------------------------------------------------------------ | -------------------------------------------------------------- |
| Server actions (`handleServerError`)                         | none; only for unexpected errors                               |
| `onRequestError` in `instrumentation.ts`                     | `scope: "request"`, `path`, `method`, `routePath`, `routeType` |
| Rate limiting (`check.ts`, `better-auth-storage.ts`)         | `scope: "rate-limit"`, identifier or store                     |
| Mailer startup check                                         | `scope: "mailer"`, host, port, user (never the password)       |
| Welcome-notification hook                                    | `scope: "welcome-notification"`                                |
| Database pool (`server/db/client.ts`)                        | `scope: "db-pool"`                                             |
| Picture cleanup (replace, remove, delete account)            | `scope: "avatar-cleanup"`                                      |
| Error boundaries (`global-error.tsx`, dashboard `error.tsx`) | `boundary` and the Next.js `digest`                            |

Error boundaries are Client Components. For them, `reportError` runs **in the
user's browser** and writes to the browser console, not to your server logs. The
`digest` lets you match a user's report to the server-side log entry for the same
error. If you want to collect boundary errors in one place, you need a tracker
that works in the browser.

What it does:

- **Development**: `console.error("[ErrorReporter]", message, payload)`.
- **Other environments**: one JSON line on stderr:
  `{"timestamp","level":"error","message","stack", ...context}`. Log
  aggregators on most platforms parse that automatically.

### Plug in an error tracker

Edit the function. It's the only place you need to change:

```ts
import * as Sentry from "@sentry/nextjs";

export function reportError(error: unknown, context?: Record<string, unknown>) {
  Sentry.captureException(error, { extra: context });
  // keep the console output so logs still show the error
}
```

Then allow the vendor's ingest domain in the CSP `connect-src` (see
[Security](security.md#add-a-third-party-origin)), and add any DSN to the env
schema and the docs.

## Logs

| Source        | Format                            | Example fields                                           |
| ------------- | --------------------------------- | -------------------------------------------------------- |
| Server action | JSON on stdout, one line per call | `level`, `scope: "action"`, `action`, `durationMs`, `ok` |
| Error         | JSON on stderr (production)       | see above                                                |
| Email         | `Email sent <message id>`         | no addresses or bodies                                   |

These rules keep the logs safe:

- Never log action inputs or results (passwords, OTPs, emails).
- Never log recipient addresses or message bodies.
- Don't put credentials in the `reportError` context.

## Health

`GET /api/health` is the readiness signal. It returns `200` with
`{"status":"ok"}` when the database answers, and `503` otherwise. The Docker
`HEALTHCHECK` calls it every 30 seconds. See
[Routes](../reference/routes.md#get-apihealth).

Monitors worth setting up:

- An uptime check on `/api/health`.
- An alert on a rising count of `scope: "rate-limit"` errors. It means the Redis
  backend is failing, and with the default fail-closed policy users are being
  turned away.
- An alert on `scope: "mailer"` errors after a deploy.
- An alert on HTTP 429 and 503 rates from the proxy.

## Startup checks

`register()` in `src/instrumentation.ts` verifies SMTP once, on the Node runtime.
It isn't awaited, so a failure is logged but doesn't delay or block boot. It's
skipped during builds where `SKIP_ENV_VALIDATION` is set.

Environment validation runs at boot too, and fails fast with a readable message.
See [Environment variables](../reference/environment-variables.md).

## Metrics and tracing

These aren't included. Next.js supports OpenTelemetry through
`instrumentation.ts`. Register the SDK in `register()` and keep the existing
mailer check.
