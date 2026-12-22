import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "~/server/auth/better-auth";
import {
  isExposedAuthEndpoint,
  redactSessionToken,
} from "~/server/auth/http-surface";
import { withClientIp } from "~/server/get-ip";

const handlers = toNextJsHandler(auth);

async function handle(request: Request) {
  const { pathname } = new URL(request.url);
  if (!isExposedAuthEndpoint(request.method, pathname)) {
    return new Response("Not Found", { status: 404 });
  }

  const isGet = request.method === "GET";
  // Built from the parts: `new Request(request)` throws on Next's request
  // object, which is not a native `Request` instance.
  const forwarded = new Request(request.url, {
    method: request.method,
    headers: withClientIp(request.headers),
    body: isGet ? undefined : await request.arrayBuffer(),
  });
  const handler = isGet ? handlers.GET : handlers.POST;
  const response = await handler(forwarded);

  return pathname === "/api/auth/get-session"
    ? await redactSessionToken(response)
    : response;
}

export { handle as GET, handle as POST };
