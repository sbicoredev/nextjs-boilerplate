/**
 * better-auth mounts dozens of HTTP endpoints under /api/auth. This app does
 * its work through Server Actions (which validate, rate limit and authorize),
 * so only what the BROWSER has to call is exposed. Everything else returns 404
 * over HTTP and stays usable from the server through `auth.api.*`.
 *
 * Adding a client-side `authClient.*` call? Allow its endpoint here.
 */
const ALLOWED = [
  // authClient.useSession()
  { methods: ["GET"], path: /^\/api\/auth\/get-session$/u },
  // authClient.signIn.social() and the provider's redirect back
  { methods: ["POST"], path: /^\/api\/auth\/sign-in\/social$/u },
  { methods: ["GET", "POST"], path: /^\/api\/auth\/callback\/[a-z-]+$/u },
  { methods: ["GET"], path: /^\/api\/auth\/error$/u },
  // authClient.signOut()
  { methods: ["POST"], path: /^\/api\/auth\/sign-out$/u },
];

export const isExposedAuthEndpoint = (method: string, pathname: string) =>
  ALLOWED.some(
    (rule) => rule.methods.includes(method) && rule.path.test(pathname)
  );

/**
 * `/get-session` includes the session token. The cookie holding it is
 * HttpOnly, so page scripts must not be able to read it back from JSON.
 */
export async function redactSessionToken(
  response: Response
): Promise<Response> {
  const body = (await response
    .clone()
    .json()
    .catch(() => null)) as { session?: { token?: string } } | null;
  if (!body?.session) {
    return response;
  }
  const { token: _token, ...session } = body.session;
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return Response.json(
    { ...body, session },
    { status: response.status, headers }
  );
}
