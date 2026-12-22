# Roles and permissions

The template ships with two roles (`admin` and `user`) and better-auth's default
admin permissions. This guide shows how to use them and how to go beyond them.

To see how the checks are layered, read
[Authorization](../architecture/authorization.md).

## Using the existing roles

| Need                                | Do this                                                         |
| ----------------------------------- | --------------------------------------------------------------- |
| Page for signed-in users            | `const user = await requireUser();`                             |
| Page for admins only                | `const admin = await requireAdmin();` (404 for everyone else)   |
| Action for signed-in users          | `rateLimitedAuthenticatedAction`                                |
| Action for admins                   | `adminAction`                                                   |
| Hide a sidebar link from non-admins | `adminOnly: true` in `src/configs/dashboard-config.ts`          |
| Branch in a client component        | `const { user } = useAuth();` then `user.role` (dashboard only) |

The sidebar flag is cosmetic, so always enforce the rule on the server too.

## Promote or demote users

- In the UI: **Dashboard, Users**, then use the role selector on a row. Admins
  can't change their own role.
- In development: `pnpm db:seed` creates `admin@example.com` as an admin.
- In an emergency, straight in the database:

  ```sql
  UPDATE "users" SET role = 'admin' WHERE email = 'you@example.com';
  ```

## Adding a role

1. Add it to `ROLES` in `src/shared/constants/auth.ts`. `UserRole`,
   `setRoleSchema` and `PermissionRow` all derive from that constant.
2. Define what the role may do (see the next section). Without that, it has no
   admin-plugin permissions.
3. Update any guards and UI that assume there are only two roles. `adminAction`
   and `requireAdmin` compare against `"admin"` explicitly.
4. `roleStatements()` in `src/shared/lib/permissions.ts` builds each row as
   `{ admin, user }` today. Add your role there so the permissions page shows it.

## Custom permissions

The permissions page is a read-only view of better-auth's access control. To
define permissions of your own, build an access controller and give it to the
admin plugin. Here's a sketch. Check better-auth's access-control documentation
for the exact API in the version you have installed:

```ts
// src/server/auth/permissions.ts
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

const statement = {
  ...defaultStatements,
  project: ["create", "update", "delete"],
} as const;

export const ac = createAccessControl(statement);

export const roles = {
  admin: ac.newRole({
    project: ["create", "update", "delete"],
    ...adminAc.statements,
  }),
  user: ac.newRole({ project: ["create"] }),
};
```

Then pass them in:

```ts
// src/server/auth/better-auth.ts
admin({ ac, roles, defaultRole: "user" }),
```

The browser client has no admin plugin, because the admin UI goes through Server
Actions. If you call `authClient.admin.*` from the browser, add `adminClient` to
`src/shared/lib/auth-client.ts` and allow those endpoints in
`src/server/auth/http-surface.ts`.

Update `roleStatements()` to read your `statement` and `roles` instead of
`defaultStatements` and `defaultRoles`, as the comment in that file says.

To check a permission on the server, use better-auth's admin API (for example
`auth.api.userHasPermission`) inside a service or action, and return an
`ActionError(ErrorMessage.auth.forbidden)` when the check fails.

## Organization or tenant scoping

The repository convention already leaves room for this. Every query takes a
scoping id as an explicit parameter ("`userId`, later `organizationId`"). If you
add multi-tenancy, put the scoping id in the action context in
`src/server/actions/client.ts`, and keep taking it only from the session.

## Testing access rules

- Unit test pure helpers such as schemas and `roleStatements`.
- For flows, extend `e2e/smoke.spec.ts`. It already checks that
  `/dashboard/users` redirects anonymous visitors to sign-in.
