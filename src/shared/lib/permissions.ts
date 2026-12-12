import {
  defaultRoles,
  defaultStatements,
} from "better-auth/plugins/admin/access";

import type { ROLES } from "~/constants/auth";

type Role = (typeof ROLES)[number];

export type PermissionRow = {
  resource: string;
  action: string;
  roles: Record<Role, boolean>;
};

/**
 * Flattens better-auth's admin-plugin statements into one row per
 * resource:action with a yes/no per role, for display. To add app-specific
 * permissions, create your own access controller
 * (`createAccessControl`) and pass it to the `admin` plugin in
 * server/auth/better-auth.ts, then read it here instead.
 */
export function roleStatements(): PermissionRow[] {
  const rows: PermissionRow[] = [];
  for (const [resource, actions] of Object.entries(defaultStatements)) {
    for (const action of actions as readonly string[]) {
      const allowed = (role: Role) =>
        (
          (defaultRoles[role].statements as Record<string, readonly string[]>)[
            resource
          ] ?? []
        ).includes(action);
      rows.push({
        resource,
        action,
        roles: { admin: allowed("admin"), user: allowed("user") },
      });
    }
  }
  return rows;
}
