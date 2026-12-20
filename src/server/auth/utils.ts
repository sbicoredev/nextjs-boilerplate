import type { UserWithRole } from "better-auth/plugins";
import type { Session } from "better-auth/types";

import type { UserRole } from "~/constants/auth";
import { ROLES } from "~/constants/auth";
import type { AuthSession, AuthUser } from "~/lib/auth-types";

/**
 * `users.role` is a nullable text column, so rows created before the admin
 * plugin (or edited by hand) can hold null or an unknown string. Anything that
 * isn't a known role is treated as the least privileged one, which keeps
 * `AuthUser.role` truthful instead of a cast that lies about `null`.
 */
export const toUserRole = (value: unknown): UserRole =>
  (ROLES as readonly unknown[]).includes(value) ? (value as UserRole) : "user";

export function mapAuthUser(user: Nullish<UserWithRole>): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    role: toUserRole(user.role),
    banned: user.banned ?? null,
  };
}

export function mapAuthSession(session: Session): AuthSession {
  return {
    id: session.id,
    token: session.token,
    expiresAt: session.expiresAt,
  };
}
