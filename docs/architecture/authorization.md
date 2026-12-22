# Authorization

Authentication answers "who are you?" and authorization answers "what are you
allowed to do?". The template has two roles and several checks that work
independently of each other.

## Roles

`ROLES = ["admin", "user"]` in `src/shared/constants/auth.ts`. The better-auth
admin plugin stores the role in the `role` column of the `users` table, and new
users get `user`. The `AuthUser` type (`src/shared/domain/auth.ts`) exposes it
as `role`.

In development, `pnpm db:seed` creates the first admin. In production, promote a
user in the database, or have another admin do it from **Dashboard, Users**.

## Where checks happen

| Layer            | Mechanism                                  | What it does                                                  |
| ---------------- | ------------------------------------------ | ------------------------------------------------------------- |
| Proxy            | cookie presence for `/dashboard/**`        | Redirects anonymous visitors to sign-in. **Optimistic only**  |
| Dashboard layout | `getCurrentSession()`                      | Checks the session against the database; redirects to sign-in |
| Page             | `requireUser()` / `requireAdmin()`         | Redirects anonymous users; returns **404** to non-admins      |
| Navigation       | `adminOnly: true` in `dashboard-config.ts` | Hides admin links from non-admins (cosmetic)                  |
| Auth HTTP API    | `src/server/auth/http-surface.ts`          | Only browser-facing endpoints exist; `/admin/*` answers 404   |
| Server action    | `authenticatedAction` / `adminAction`      | Rejects with "Unauthorized!" / "Forbidden!"                   |
| better-auth API  | admin plugin                               | Checks the caller's role again from the session headers       |
| Repository       | owner id in every `WHERE`                  | Stops one user from reading or changing another user's rows   |

Treat the proxy and the sidebar as conveniences. The security boundary is the
action client, the guards and the repository scoping.

### Why a 404 for admin pages

`requireAdmin()` calls `notFound()` instead of returning a 403. That way
ordinary users can't tell that `/dashboard/users` and `/dashboard/permissions`
exist.

## Admin actions

`adminAction` builds on `rateLimitedAuthenticatedAction` and rejects anyone whose
`role` isn't `admin`. The admin feature (`src/features/admin`) offers:

| Action                     | Effect                                                                                    | Self-target blocked |
| -------------------------- | ----------------------------------------------------------------------------------------- | ------------------- |
| `setUserRoleAction`        | change a user's role                                                                      | yes                 |
| `banUserAction`            | ban with optional reason (max 200 chars) and duration (1 to 365 days, omit for permanent) | yes                 |
| `unbanUserAction`          | lift a ban                                                                                | no                  |
| `removeUserAction`         | delete a user                                                                             | yes                 |
| `revokeUserSessionsAction` | sign a user out everywhere                                                                | no                  |

`assertNotSelf` keeps an admin from demoting, banning or deleting their own
account by accident. The actions are the only way in, because better-auth's
`/api/auth/admin/*` endpoints aren't exposed over HTTP. The service layer calls
better-auth's admin API, which checks the caller's role once more.
`src/features/action-authorization.test.ts` tests every action against
anonymous and non-admin callers.

The user list (`listUsers`) has 10 users per page, is sorted by creation date
and can be searched by email (`contains`). `listUsersQuerySchema` parses the `q`
and `page` query parameters and falls back to safe defaults when they're
malformed.

## Permission matrix

**Dashboard, Permissions** renders `roleStatements()`
(`src/shared/lib/permissions.ts`). It flattens better-auth's default admin
statements and roles into one row per `resource:action`, with a yes or no for
each role. The page only displays better-auth's access control. To define your
own permissions, see [Roles and permissions](../guides/roles-and-permissions.md).

## Ownership rules for new code

1. Take the user id from `ctx.user.id`. Never accept `userId` in an input schema.
2. Pass it to the repository, which puts it in the `WHERE` clause of every query.
3. When no row matches for that owner, throw `ActionError("... not found.")`.
   Don't reveal that the row exists for someone else.
4. Use `adminAction` for anything only admins may do, and guard the page with
   `requireAdmin()`.

## Banned users

better-auth manages the `banned`, `ban_reason` and `ban_expires` columns on
`users`. A banned user can't sign in, and banning also revokes their sessions
through better-auth's admin plugin.
