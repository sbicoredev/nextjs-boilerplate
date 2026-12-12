import "server-only";

import { auth } from "~/server/auth/better-auth";

import type { BanUserInput, SetRoleInput, UserIdInput } from "../schemas";
import { PAGE_SIZE } from "../schemas";

/**
 * Thin wrappers over better-auth's admin plugin. better-auth re-checks the
 * caller's role from the session headers, so these stay safe even if an
 * action's own guard were ever removed (defense in depth).
 */

export async function listUsers(
  { q, page }: { q: string; page: number },
  headers: Headers
) {
  return await auth.api.listUsers({
    headers,
    query: {
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
      sortBy: "createdAt",
      sortDirection: "desc",
      ...(q && {
        searchValue: q,
        searchField: "email" as const,
        searchOperator: "contains" as const,
      }),
    },
  });
}

export async function setUserRole(input: SetRoleInput, headers: Headers) {
  return await auth.api.setRole({ headers, body: input });
}

export async function banUser(input: BanUserInput, headers: Headers) {
  return await auth.api.banUser({
    headers,
    body: {
      userId: input.userId,
      banReason: input.reason,
      banExpiresIn: input.days ? input.days * 24 * 60 * 60 : undefined,
    },
  });
}

export async function unbanUser(input: UserIdInput, headers: Headers) {
  return await auth.api.unbanUser({ headers, body: input });
}

export async function removeUser(input: UserIdInput, headers: Headers) {
  return await auth.api.removeUser({ headers, body: input });
}

export async function revokeUserSessions(input: UserIdInput, headers: Headers) {
  return await auth.api.revokeUserSessions({ headers, body: input });
}
