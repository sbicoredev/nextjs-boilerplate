# Authorization

Authentication answers "who are you"; authorization answers "what may you do".
The template has two roles and several independent checks.

## Roles

`ROLES = ["admin", "user"]` in `src/shared/constants/auth.ts`. better-auth's
admin plugin stores the role on `user.role` and defaults new users to `user`.
The `AuthUser` type (`src/features/auth/types.ts`) exposes it as `role`.

The first admin is created by `pnpm db:seed` in development. In production,
promote a user in the database or with another admin through
**Dashboard, Users**.

## Where checks happen

| Layer            | Mechanism                                  | What it does                                                     |
| ---------------- | ------------------------------------------ | ---------------------------------------------------------------- |
| Proxy            | cookie presence for `/dashboard/**`        | Redirects anonymous visitors to sign-in. **Optimistic only**     |
| Dashboard layout | `getCurrentSession()`                      | Validates the session against the database; redirects to sign-in |
| Page             | `requireUser()` / `requireAdmin()`         | Redirects anonymous users; returns **404** to non-admins         |
| Navigation       | `adminOnly: true` in `dashboard-config.ts` | Hides admin links from non-admins (cosmetic)                     |
| Server action    | `authenticatedAction` / `adminAction`      | Rejects with "Unauthorized!" / "Forbidden!"                      |
| better-auth API  | admin plugin                               | Re-checks the caller's role from the session headers             |
| Repository       | owner id in every `WHERE`                  | Prevents reading or changing another user's rows                 |

Treat the proxy and the sidebar as usability features. The action client,
guards and repository scoping are the security boundary.

### Why a 404 for admin pages

`requireAdmin()` calls `notFound()` rather than returning 403, so the existence
of `/dashboard/users` and `/dashboard/permissions` is not revealed to ordinary
users.

## Admin actions

`adminAction` extends `rateLimitedAuthenticatedAction` and rejects anyone whose
`role` is not `admin`. The admin feature (`src/features/admin`) offers:

| Action                     | Effect                                                                                    | Self-target blocked |
| -------------------------- | ----------------------------------------------------------------------------------------- | ------------------- |
| `setUserRoleAction`        | change a user's role                                                                      | yes                 |
| `banUserAction`            | ban with optional reason (max 200 chars) and duration (1 to 365 days, omit for permanent) | yes                 |
| `unbanUserAction`          | lift a ban                                                                                | no                  |
| `removeUserAction`         | delete a user                                                                             | yes                 |
| `revokeUserSessionsAction` | sign a user out everywhere                                                                | no                  |

`assertNotSelf` stops an admin from demoting, banning or deleting their own
account by accident. The service layer calls better-auth's admin API, which
verifies the caller's role again.

The user list (`listUsers`) is paginated (10 per page), sorted by creation date,
and searchable by email (`contains`). The `q` and `page` query parameters are
parsed by `listUsersQuerySchema` and fall back to safe defaults if malformed.

## Permission matrix

**Dashboard, Permissions** renders `roleStatements()`
(`src/shared/lib/permissions.ts`), which flattens better-auth's default admin
statements and roles into one row per `resource:action` with a yes/no per role.
It is a display of better-auth's access control. To define your own permissions,
see [Roles and permissions](../guides/roles-and-permissions.md).

## Ownership rules for new code

1. Take the user id from `ctx.user.id`. Never accept `userId` in an input schema.
2. Pass it to the repository, which puts it in the `WHERE` clause of every query.
3. When a row is not found for that owner, throw `ActionError("... not found.")`
   instead of revealing that it exists for someone else.
4. Use `adminAction` for anything only admins may do, and guard the page with
   `requireAdmin()`.

## Banned users

The `banned`, `banReason` and `banExpires` columns on `user` are managed by
better-auth. A banned user cannot sign in, and banning also revokes their
sessions through better-auth's admin plugin.
