# Roles and permissions

The template ships two roles (`admin`, `user`) and better-auth's default admin
permissions. This guide covers using them and growing beyond them.

For how checks are layered, read [Authorization](../architecture/authorization.md).

## Using the existing roles

| Need                                   | Do this                                                         |
| -------------------------------------- | --------------------------------------------------------------- |
| Page for signed-in users               | `const user = await requireUser();`                             |
| Page for admins only                   | `const admin = await requireAdmin();` (404 for everyone else)   |
| Action for signed-in users             | `rateLimitedAuthenticatedAction`                                |
| Action for admins                      | `adminAction`                                                   |
| Hide a sidebar link from non-admins    | `adminOnly: true` in `src/configs/dashboard-config.ts`          |
| Branch in a client component           | `const { user } = useAuth();` then `user.role` (dashboard only) |

The sidebar flag is cosmetic. Always enforce on the server as well.

## Promote or demote users

- In the UI: **Dashboard, Users**, then the role selector on a row. An admin
  cannot change their own role.
- In development: `pnpm db:seed` creates `admin@example.com` as an admin.
- In an emergency, directly in the database:

  ```sql
  UPDATE "user" SET role = 'admin' WHERE email = 'you@example.com';
  ```

## Adding a role

1. Add it to `ROLES` in `src/shared/constants/auth.ts`. `UserRole`,
   `setRoleSchema` and `PermissionRow` derive from this constant.
2. Define what the role may do (next section), otherwise it has no admin-plugin
   permissions.
3. Update guards and UI that assume only two roles. `adminAction` and
   `requireAdmin` compare against `"admin"` explicitly.
4. `roleStatements()` in `src/shared/lib/permissions.ts` currently builds each
   row as `{ admin, user }`. Add your role there so the permissions page shows it.

## Custom permissions

The permissions page is a read-only view of better-auth's access control. To
define app-specific permissions, build your own access controller and hand it to
both admin plugins. A sketch (check better-auth's access-control documentation for
the exact API of your installed version):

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

```ts
// src/server/auth/auth-client.ts
adminClient({ ac, roles }),
```

Update `roleStatements()` to read your `statement` and `roles` instead of
`defaultStatements` and `defaultRoles`, as the comment in that file says.

Check a permission on the server with better-auth's admin API (for example
`auth.api.userHasPermission`) inside a service or action, and return an
`ActionError(ErrorMessage.auth.forbidden)` when it fails.

## Organisation or tenant scoping

The repository convention reserves room for it: every query takes a scoping id
as an explicit parameter ("`userId`, later `organizationId`"). If you add
multi-tenancy, add the scoping id to the action context in
`src/server/actions/client.ts` and keep accepting it only from the session.

## Testing access rules

- Unit test pure helpers such as schemas and `roleStatements`.
- For flows, extend `e2e/smoke.spec.ts`. It already asserts that `/dashboard/users`
  redirects anonymous visitors to sign-in.
