import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { getAuthHeaders } from "../get-ip";
import { auth } from "./better-auth";
import { mapAuthUser } from "./utils";

export const getCurrentSession = cache(async () => {
  const requestHeaders = await getAuthHeaders();
  // A Server Action can rotate the session cookie (password change). The
  // re-render in that same request has to read the new one: `cookies()` shows
  // it, the request's Cookie header doesn't.
  requestHeaders.set("cookie", (await cookies()).toString());
  const result = await auth.api.getSession({ headers: requestHeaders });
  if (!result) {
    return null;
  }
  return {
    user: mapAuthUser(result.user),
    sessionId: result.session.id,
  };
});
