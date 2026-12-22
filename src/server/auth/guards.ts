import "server-only";

import { notFound, redirect } from "next/navigation";

import { AUTH_REDIRECT_PATHS, AUTH_ROUTES } from "~/constants/auth";

import { getCurrentSession } from "./get-current-session";

export const requireUser = async () => {
  const data = await getCurrentSession();
  if (!data) {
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

/**
 * For the sign-in and sign-up pages. Checked against the database, not the
 * cookie: a revoked or expired session must still be able to sign in again.
 */
export const redirectIfSignedIn = async () => {
  if (await getCurrentSession()) {
    redirect(AUTH_REDIRECT_PATHS.afterSignIn);
  }
};
