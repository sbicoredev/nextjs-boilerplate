# Server actions

Every mutation goes through [next-safe-action](https://next-safe-action.dev).
The shared clients live in `src/server/actions/client.ts`, and the client you
pick decides whether an action gets logging, rate limiting and access control.

## Client hierarchy

Each client adds one thing to the client it extends:

```mermaid
flowchart TD
    A["publicAction<br/>logging + error handling (the base)"]
    A --> B["rateLimitedPublicAction<br/>+ general rate limit, keyed by client IP"]
    A --> C["authRoutesActionClient<br/>+ stricter auth-route limit, keyed by client IP"]
    A --> D["authenticatedAction<br/>+ requires a valid session"]
    D --> E["rateLimitedAuthenticatedAction<br/>+ per-user limit, keyed by user and action name"]
    E --> F["adminAction<br/>+ requires role = admin"]
```

| Client                           | Use for                                   | Context added             |
| -------------------------------- | ----------------------------------------- | ------------------------- |
| `publicAction`                   | rare public actions that need no limit    | none                      |
| `rateLimitedPublicAction`        | public actions (contact form, newsletter) | none                      |
| `authRoutesActionClient`         | sign-in, sign-up, OTP, password reset     | none                      |
| `authenticatedAction`            | signed-in actions that need no limit      | `ctx.user`                |
| `rateLimitedAuthenticatedAction` | the default for signed-in actions         | `ctx.user`                |
| `adminAction`                    | admin-only actions                        | `ctx.user`, `ctx.isAdmin` |

`ctx.user` is an `AuthUser` (`id`, `name`, `email`, `image`, `role`, `banned`).

## Writing an action

```ts
"use server";

import { rateLimitedAuthenticatedAction } from "~/server/actions/client";

import { notificationIdSchema } from "../schemas";
import { deleteNotification } from "../server/notification-service";

export const deleteNotificationAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "deleteNotificationAction" })
  .inputSchema(notificationIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    await deleteNotification(ctx.user.id, parsedInput.id);
  });
```

A few rules:

- **`metadata({ actionName })` is required.** The metadata schema won't compile
  without it. The name shows up in logs, and it's also the identifier for the
  per-user rate limit.
- **No `userId` in the schema.** Use `ctx.user.id`.
- **Keep actions thin.** Validate, authorize, then call a service function.
- **Hooks import actions directly** from `actions/<name>-action.ts`. Those files
  start with `"use server"`.

## Error handling

`handleServerError` in `client.ts` decides what the user sees:

| Thrown error           | User sees                | Reported?              |
| ---------------------- | ------------------------ | ---------------------- |
| better-auth `APIError` | its message              | no                     |
| `ActionError`          | its message              | no                     |
| anything else          | `Internal server error.` | yes, via `reportError` |

Use `ActionError` (`src/server/actions/action-error.ts`) for failures you expect
and that are safe to show: not found, forbidden, rate limited, unauthorized.
Without it, those would be hidden behind the generic message and would fill your
error logs.

Validation errors use the `flattened` shape (`fieldErrors` and `formErrors`).

The error strings live in `src/shared/constants/error-message.ts`.

## Rate limiting in actions

- `authRoutesActionClient` and `rateLimitedPublicAction` look up the client IP
  (`getIP()`) and check the auth or general limiter.
- `rateLimitedAuthenticatedAction` uses one shared per-user limiter
  (`USER_RATE_LIMIT_*`) keyed by `userId:actionName`, so each action gets its own
  bucket for each user.
- All three come from one factory (`createRateLimitMiddleware`). They throw
  `ActionError("Too many requests. Please try again later.")` when the limit is
  hit, and a separate "temporarily unavailable" error when the rate-limit backend
  is down (fail closed).
- Everything is skipped when `RATE_LIMIT_ENABLED` is false.

See [Rate limiting](rate-limiting.md).

## Logging

`loggerMiddleware` runs on every action and writes one JSON line:

```json
{
  "level": "info",
  "scope": "action",
  "action": "deleteNotificationAction",
  "durationMs": 12,
  "ok": true
}
```

Inputs and results are left out of the log on purpose, because they contain
passwords, OTP codes and email addresses.

## Calling actions from the client

Client components don't call actions straight from event handlers. They wrap
them in TanStack Query hooks under `features/<name>/hooks/`. next-safe-action
returns `{ data, serverError, validationErrors }` instead of throwing, so the
hooks turn `serverError` into a thrown `Error`. That lets TanStack Query's global
handler show a toast:

```ts
const result = await listNotificationsAction();
if (result?.serverError) {
  throw new Error(result.serverError);
}
return result?.data ?? EMPTY;
```

See `src/features/notification/hooks/use-notifications.ts`. The global handler
in `src/shared/lib/query-client.ts` ignores Next.js redirect errors, and it
respects `meta: { skipGlobalHandler: true }` for background polling.

## Redirects inside actions

Auth actions call `redirect()` after they succeed. Any target that comes from the
user has to go through `getSafeRedirectPath(candidate, fallback)`
(`src/shared/utils/safe-redirect.ts`). It accepts only same-origin relative paths
and rejects absolute URLs, `//host`, backslash tricks and encoded variants.

## Catalog

[Server actions catalog](../reference/server-actions.md) lists every action with
its client and schema.

## Consuming action results on the client

next-safe-action returns failures as data (`serverError`, `validationErrors`),
not as exceptions. Use one of three patterns, all helpers live in
`src/shared/lib/action-result.ts` and `src/shared/utils/form.ts`:

| Situation                                 | Pattern                                                                            |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| A form                                    | return the raw result from the mutation, then `applyActionErrors(formApi, result)` |
| A button that toasts (admin actions, ...) | `getActionError(result)` and toast the message                                     |
| A query or an optimistic update           | `unwrapActionResult(result)` so react-query sees a real error (rollback/retry)     |

Don't throw from `onSuccess`: throw from `mutationFn` (via `unwrapActionResult`).
Reading data through a Server Action is the exception, not the rule (actions run
one at a time and are meant for mutations); the notification poll is the one
place the template does it, and it has its own rate-limit bucket for that reason.
