/** `/dashboard` and anything below it, but not `/dashboard-foo`. */
export const isProtectedPath = (pathname: string) =>
  pathname === "/dashboard" || pathname.startsWith("/dashboard/");
