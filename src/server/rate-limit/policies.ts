import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { serverEnv } from "~/env/server";

export const redis = Redis.fromEnv();

// The limiters are built lazily, on first use, rather than at import time.
// `next build` (and the Docker build) runs with SKIP_ENV_VALIDATION=1, where
// t3-env does not apply schema defaults, so reading RATE_LIMIT_* while a
// module loads would hand `slidingWindow` an `undefined s` window and crash
// page-data collection.
let general: Ratelimit | undefined;
let authRoutes: Ratelimit | undefined;

// General API rate limit
export function getGeneralRateLimit(): Ratelimit {
  general ??= new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(
      serverEnv.RATE_LIMIT_MAX,
      `${serverEnv.RATE_LIMIT_TTL} s`
    ),
    analytics: true,
    prefix: "@ratelimit/general",
  });
  return general;
}

// Stricter for auth endpoints
export function getAuthRoutesRateLimit(): Ratelimit {
  authRoutes ??= new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(
      serverEnv.AUTH_RATE_LIMIT_MAX,
      `${serverEnv.AUTH_RATE_LIMIT_TTL} s`
    ),
    analytics: true,
    prefix: "@ratelimit/auth",
  });
  return authRoutes;
}

// Optional: Per-user (after auth)
export function createUserRateLimit(userId: string) {
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(
      serverEnv.RATE_LIMIT_MAX,
      `${serverEnv.RATE_LIMIT_TTL} s`
    ),
    prefix: `@ratelimit/user/${userId}`,
  });
}
