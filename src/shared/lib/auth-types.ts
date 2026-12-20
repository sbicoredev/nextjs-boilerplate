import type { UserRole } from "~/constants/auth";

/** The user as the UI sees it (mapped from better-auth in server/auth/utils). */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  banned: boolean | null;
}

export interface AuthSession {
  id: string;
  token: string;
  expiresAt: Date;
}
