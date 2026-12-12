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

const authRoutes: string[] = Object.values(AUTH_ROUTES);
const protectedUrl = ["/dashboard"];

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

  if (authRoutes.includes(pathname) || pathname.startsWith("/auth")) {
    // if already login prevent access to auth page
    if (sessionCookie) {
      return NextResponse.redirect(
        new URL(AUTH_REDIRECT_PATHS.afterSignIn, request.nextUrl)
      );
    }
    return NextResponse.next();
  }

  if (
    (protectedUrl.includes(pathname) || pathname.startsWith("/dashboard")) &&
    !sessionCookie
  ) {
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
 * Matcher runs for all routes.
 * To skip assets or APIs, use a negative matcher from docs.
 */
export const config = {
  matcher: [
    {
      /*
       * Match all request paths except for the ones starting with:
       * - api (API routes)
       * - _next/static (static files)
       * - _next/image (image optimization files)
       * - favicon.ico, sitemap.xml, robots.txt, manifest, icon (metadata files)
       */
      source:
        "/((?!api|_next/static|_next/image|favicon.ico|assets|sitemap.xml|robots.txt|manifest|icon|.well-known).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "next-action" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
