import { AUTH_ROUTES } from "~/constants/auth";

const authRoutes: readonly string[] = Object.values(AUTH_ROUTES);

/** Exact auth pages only; prefix matching would also catch e.g. `/authors`. */
export const isAuthPath = (pathname: string) => authRoutes.includes(pathname);

/** `/dashboard` and anything below it, but not `/dashboard-foo`. */
export const isProtectedPath = (pathname: string) =>
  pathname === "/dashboard" || pathname.startsWith("/dashboard/");
