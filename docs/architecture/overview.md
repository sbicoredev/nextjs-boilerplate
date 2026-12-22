# Architecture overview

This is a Next.js 16 App Router application. better-auth handles authentication,
PostgreSQL (through Drizzle) stores the data, next-safe-action handles
mutations, and Upstash Redis rate limiting guards against abuse.

```mermaid
flowchart TD
    Browser --> Proxy["proxy.ts<br/>general rate limit by IP,<br/>optimistic auth redirect"]
    Proxy --> Route["Route (src/app)"]
    Route -->|"Server Component"| Guard["guard, then service, then render"]
    Route -->|"Client Component"| Hook["TanStack Query hook"]
    Hook --> Action["Server action<br/>rate limit, session and role check,<br/>Zod validation, logging"]
    Guard --> Service["Service (features/*/server)<br/>business rules"]
    Browser -->|"/api/auth/*, a few endpoints"| BA
    Action --> Service
    Service --> Repo[Repository]
    Service --> BA[better-auth API]
    Repo --> DB[("PostgreSQL via Drizzle")]
    BA --> DB
```

## Layers and their responsibilities

| Layer          | Location                          | Responsibility                                                                                    |
| -------------- | --------------------------------- | ------------------------------------------------------------------------------------------------- |
| Proxy          | `src/proxy.ts`                    | Edge-style gate: general rate limit and a cookie-presence redirect. Never the real security check |
| Route          | `src/app/**`                      | Routing, metadata, guards (`requireUser`, `requireAdmin`)                                         |
| Action         | `features/*/actions`              | Public mutation API. Validates input and picks the right client                                   |
| Service        | `features/*/server/*-service.ts`  | Business logic. Gets the user's identity from the action context                                  |
| Repository     | `features/*/server/repository.ts` | Queries only. Always scoped by owner id                                                           |
| Infrastructure | `src/server/**`                   | better-auth, database client, rate limiting, object storage, mailer                               |

Dependencies point one way: `app -> features -> server -> shared`.
`pnpm deps:check` enforces it. See
[Code conventions](../contributing/code-conventions.md#dependency-rules).

## Request lifecycle

### A page request

1. `proxy.ts` works out the client IP and applies the general rate limit (when
   it's enabled). For `/dashboard/**`, it redirects to
   `/signin?callback-url=...` if there's no session cookie. The matcher skips
   `/api`, static assets and metadata files. It counts prefetches and Server
   Action requests too, because a client can fake the headers that mark them.
2. The route-group layout runs. The dashboard layout calls `getCurrentSession()`,
   which asks better-auth to check the session against the database. That is
   the real authentication check. The proxy's cookie test only decides where to
   redirect.
3. Pages that need a role call `requireAdmin()`, which returns a 404 to
   non-admins so admin routes aren't revealed.
4. Server Components read data through a feature's service and hand it to client
   components, often as TanStack Query `initialData`.

### A mutation

```mermaid
sequenceDiagram
    participant UI as Client component
    participant Q as TanStack Query hook
    participant A as Server action
    participant S as Service
    participant D as Repository or better-auth
    UI->>Q: mutate(input)
    Q->>A: call the action
    A->>A: log, rate limit, check session and role, validate with Zod
    A->>S: call with ctx.user.id
    S->>D: query or API call
    D-->>S: result
    S-->>A: data (or an ActionError)
    A-->>Q: data or serverError
    Q-->>UI: update the cache, or show an error toast
```

1. A client component calls a TanStack Query mutation that wraps a server action.
2. The action's client (`authRoutesActionClient`,
   `rateLimitedAuthenticatedAction`, `adminAction` and so on) logs the call,
   rate limits it, checks the session and role, and validates the input with
   Zod.
3. The action calls a service and passes `ctx.user.id` as the owner. The service
   then calls the repository or a better-auth API.
4. Expected failures throw `ActionError` or better-auth's `APIError`, and the
   user sees their message as written. Anything else is reported and shown as
   "Internal server error."

## Design principles

- **Identity comes from the session, never from input.** Schemas have no
  `userId`, and repositories require the owner id as a parameter.
- **Defense in depth.** The proxy redirect, the layout check, the action client
  and better-auth's own role check each work on their own.
- **One place per decision.** The rate-limit fail mode is in
  `src/server/rate-limit/check.ts`, error reporting in
  `src/shared/lib/error-reporter.ts`, client IP resolution in
  `src/server/resolve-client-ip.ts` and safe redirects in
  `src/shared/utils/safe-redirect.ts`.
- **Build once, configure at runtime.** The Docker build runs with
  `SKIP_ENV_VALIDATION=1`, so one image can move from environment to
  environment. Only `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_APP_NAME` are fixed
  at build time.
- **Fail closed.** If the rate-limit backend is down, requests are rejected.
- **No secrets or personal data in logs.** Action logs leave out inputs and
  results, and email logs record only the message id.

## Key technology choices

| Concern       | Choice                                  | Notes                                                          |
| ------------- | --------------------------------------- | -------------------------------------------------------------- |
| Auth          | better-auth                             | Email + password, email OTP, admin plugin, Google/GitHub OAuth |
| Database      | PostgreSQL, Drizzle ORM                 | SQL migrations in `migrations/`                                |
| Mutations     | next-safe-action                        | Middleware chain, Zod validation                               |
| Validation    | Zod 4                                   | Shared by forms, actions and env parsing                       |
| Server state  | TanStack Query                          | Global error toast, optimistic updates                         |
| UI state      | Zustand                                 | Theme customizer, saved in a cookie                            |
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
- [Code conventions](../contributing/code-conventions.md)
- [Frontend](frontend.md)
