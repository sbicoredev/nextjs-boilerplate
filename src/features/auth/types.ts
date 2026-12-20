// Kept for backwards compatibility; the types live in shared code so that
// `shared/` never has to import from a feature.
export type { UserRole } from "~/constants/auth";
export type { AuthSession, AuthUser } from "~/lib/auth-types";
