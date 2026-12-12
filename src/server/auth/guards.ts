import "server-only";

import { notFound, redirect } from "next/navigation";

import { AUTH_ROUTES } from "~/constants/auth";

import { getCurrentSession } from "./get-current-session";

export const requireUser = async () => {
  const data = await getCurrentSession();
  if (!(data?.user && data.session)) {
    return redirect(AUTH_ROUTES.signIn);
  }
  return data.user;
};

/**
 * For admin-only pages. Non-admins get a 404 rather than a 403 so the
 * existence of admin routes isn't revealed.
 */
export const requireAdmin = async () => {
  const user = await requireUser();
  if (user.role !== "admin") {
    return notFound();
  }
  return user;
};
