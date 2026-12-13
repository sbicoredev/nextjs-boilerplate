# Architecture overview

A Next.js 16 App Router application. Authentication is delegated to
better-auth, persistence to PostgreSQL through Drizzle, mutations to
next-safe-action, and abuse protection to Upstash Redis rate limiting.

```
Browser
  |
  v
proxy.ts                      rate limit (general, by IP), optimistic auth redirect
  |
  v
Route (src/app)               Server Component: guard -> service -> render
  |                           Client Component: TanStack Query hook -> action
  v
Server action                 publicAction -> rate limit -> auth -> admin check
  |                           Zod input validation, structured logging
  v
Service (features/*/server)   business rules; calls repository or better-auth API
  |
  v
Repository -> Drizzle -> PostgreSQL
```

## Layers and their responsibilities

| Layer          | Location                          | Responsibility                                                                                    |
| -------------- | --------------------------------- | ------------------------------------------------------------------------------------------------- |
| Proxy          | `src/proxy.ts`                    | Edge-style gate: general rate limit and a cookie-presence redirect. Never the real security check |
| Route          | `src/app/**`                      | Routing, metadata, guards (`requireUser`, `requireAdmin`)                                         |
| Action         | `features/*/actions`              | Public mutation API. Validates input, picks the right client                                      |
| Service        | `features/*/server/*-service.ts`  | Business logic. Takes identity from the action context                                            |
| Repository     | `features/*/server/repository.ts` | Queries only. Always scoped by owner id                                                           |
| Infrastructure | `src/server/**`                   | better-auth, database client, rate limiting, mailer                                               |

## Request lifecycle

### A page request

1. `proxy.ts` resolves the client IP, applies the general rate limit (when
   enabled) and, for `/dashboard/**`, redirects to `/signin?callback-url=...` if
   there is no session cookie. The matcher skips `/api`, static assets, metadata
   files, prefetches and server action requests.
2. The route-group layout runs. The dashboard layout calls `getCurrentSession()`,
   which asks better-auth to validate the session against the database. This is
   the real authentication check. The proxy's cookie test only decides where to
   redirect.
3. Pages that need a role call `requireAdmin()`, which returns a 404 for
   non-admins so admin routes are not revealed.
4. Server Components read data through a feature's service and pass it to client
   components, often as TanStack Query `initialData`.

### A mutation

1. A client component calls a TanStack Query mutation that wraps a server action.
2. The action's client (`authRoutesActionClient`, `rateLimitedAuthenticatedAction`,
   `adminAction`, ...) logs, rate limits, checks the session and role, and
   validates input with Zod.
3. The action calls a service, passing `ctx.user.id` as the owner. The service
   calls the repository or a better-auth API.
4. Expected failures throw `ActionError` or better-auth `APIError` and reach the
   user verbatim. Anything else is reported and masked as "Internal server error."

## Design principles

- **Identity comes from the session, never from input.** Schemas contain no
  `userId`. Repositories require the owner id as a parameter.
- **Defence in depth.** The proxy redirect, the layout check, the action client
  and better-auth's own role check each stand alone.
- **One place per decision.** Rate-limit fail mode (`src/server/rate-limit/check.ts`),
  error reporting (`src/shared/lib/error-reporter.ts`), client IP resolution
  (`src/server/resolve-client-ip.ts`), safe redirects
  (`src/shared/utils/safe-redirect.ts`).
- **Build once, configure at runtime.** The Docker build runs with
  `SKIP_ENV_VALIDATION=1`, so one image is promoted across environments. The
  only values fixed at build time are `NEXT_PUBLIC_APP_URL` and
  `NEXT_PUBLIC_APP_NAME`.
- **Fail closed.** If the rate-limit backend is down, requests are rejected.
- **No secrets or personal data in logs.** Action logs omit inputs and results;
  email logs record only the message id.

## Key technology choices

| Concern       | Choice                                  | Notes                                                          |
| ------------- | --------------------------------------- | -------------------------------------------------------------- |
| Auth          | better-auth                             | Email + password, email OTP, admin plugin, Google/GitHub OAuth |
| Database      | PostgreSQL, Drizzle ORM                 | SQL migrations in `migrations/`                                |
| Mutations     | next-safe-action                        | Middleware chain, Zod validation                               |
| Validation    | Zod 4                                   | Shared by forms, actions and env parsing                       |
| Server state  | TanStack Query                          | Global error toast, optimistic updates                         |
| UI state      | Zustand                                 | Theme customizer, persisted in a cookie                        |
| UI            | Tailwind CSS 4, shadcn/ui               | Components built on `@base-ui/react`                           |
| Forms         | TanStack Form                           |                                                                |
| Email         | Nodemailer, react-email                 | Templates are React components                                 |
| Rate limiting | Upstash Ratelimit                       | Local development uses Valkey behind a REST shim               |
| Config        | `@t3-oss/env-nextjs`                    | Fails fast at boot                                             |
| Quality       | Biome via Ultracite, Vitest, Playwright | Husky and lint-staged on commit                                |

## Read next

- [Authentication](authentication.md) and [Authorization](authorization.md)
- [Server actions](server-actions.md)
- [Rate limiting](rate-limiting.md)
- [Data layer](data-layer.md)
- [Frontend](frontend.md)
