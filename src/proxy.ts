import { getSessionCookie } from "better-auth/cookies";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  AUTH_REDIRECT_PATHS,
  AUTH_ROUTES,
  CALLBACK_QUERY_NAME,
} from "~/constants/auth";
import { serverEnv } from "~/env/server";

import { resolveIp } from "./server/get-ip";
import { checkRateLimit } from "./server/rate-limit/check";
import { getGeneralRateLimit } from "./server/rate-limit/policies";
import { isAuthPath, isProtectedPath } from "./server/route-matching";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Next.js 15+ has no `request.ip`; see server/resolve-client-ip.ts for how
  // the client address is derived from headers without trusting spoofable ones.
  const ip = resolveIp(request.headers);

  if (serverEnv.RATE_LIMIT_ENABLED) {
    const outcome = await checkRateLimit(getGeneralRateLimit(), ip);
    if (!outcome.ok && outcome.reason === "rate_limited") {
      const { limit, remaining, reset } = outcome.result;
      return new NextResponse("Too Many Requests, Please try again later.", {
        status: 429,
        headers: {
          "X-RateLimit-Limit": limit.toString(),
          "X-RateLimit-Remaining": remaining.toString(),
          "X-RateLimit-Reset": reset.toString(),
          "Retry-After": Math.ceil((reset - Date.now()) / 1000).toString(),
        },
      });
    }
    if (!outcome.ok && outcome.reason === "backend_unavailable") {
      // checkRateLimit already reported the error; fail-closed policy is
      // decided once, in one place — see server/rate-limit/check.ts.
      return new NextResponse("Service Unavailable", { status: 503 });
    }
  }

  const sessionCookie = getSessionCookie(request);

  if (isAuthPath(pathname)) {
    // if already login prevent access to auth page
    if (sessionCookie) {
      return NextResponse.redirect(
        new URL(AUTH_REDIRECT_PATHS.afterSignIn, request.nextUrl)
      );
    }
    return NextResponse.next();
  }

  if (isProtectedPath(pathname) && !sessionCookie) {
    // Built with URLSearchParams so a "?a=1&b=2" in the original URL stays
    // inside the callback value instead of leaking into this redirect's
    // own query string.
    const signInUrl = new URL(AUTH_ROUTES.signIn, request.nextUrl);
    signInUrl.searchParams.set(
      CALLBACK_QUERY_NAME,
      `${pathname}${request.nextUrl.search}`
    );
    return NextResponse.redirect(signInUrl);
  }

  // Note: do NOT pass `{ headers }` here. That option sets RESPONSE headers,
  // and forwarding `request.headers` there echoed the client's own Cookie
  // header back in every response.
  return NextResponse.next();
}

/**
 * Runs for page requests only. Skipped on purpose:
 *  - `/api` (own rate limiting, see server/auth/better-auth.ts) and `/_next`
 *  - `/assets/**` and `/.well-known/**`
 *  - anything with a file extension: favicon.ico, robots.txt, sitemap.xml,
 *    manifest.webmanifest, logo.svg, opengraph-image.png, ... so static files
 *    never burn rate-limit budget or hit Redis.
 * Each exclusion is anchored on a path boundary (`api(?:/|$)`, `assets/`), so
 * a future `/apikeys` or `/assets-report` page is still protected. This must
 * stay a string literal: Next.js analyses it statically. It is unit tested in
 * src/proxy.test.ts.
 */
export const config = {
  matcher: [
    {
      source: "/((?!api(?:/|$)|_next/|assets/|\\.well-known/|.*\\..*).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "next-action" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
