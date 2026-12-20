import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { serverEnv } from "~/env/server";

// Everything here is built lazily, on first use, rather than at import time.
// `next build` (and the Docker build) runs with SKIP_ENV_VALIDATION=1, where
// t3-env does not apply schema defaults, so reading RATE_LIMIT_* while a
// module loads would hand `slidingWindow` an `undefined s` window and crash
// page-data collection. Lazy Redis also means an app that runs with
// RATE_LIMIT_ENABLED=false never needs Upstash credentials at all.
let redisInstance: Redis | undefined;

export function getRedis(): Redis {
  redisInstance ??= Redis.fromEnv();
  return redisInstance;
}

const limiters = new Map<string, Ratelimit>();

function getLimiter(
  name: string,
  max: number,
  windowSeconds: number,
  analytics = true
) {
  let limiter = limiters.get(name);
  if (!limiter) {
    limiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(max, `${windowSeconds} s`),
      analytics,
      prefix: `@ratelimit/${name}`,
    });
    limiters.set(name, limiter);
  }
  return limiter;
}

/** Per client IP; pages and public Server Actions. */
export const getGeneralRateLimit = () =>
  getLimiter("general", serverEnv.RATE_LIMIT_MAX, serverEnv.RATE_LIMIT_TTL);

/** Per client IP; stricter, for credential-style endpoints. */
export const getAuthRoutesRateLimit = () =>
  getLimiter(
    "auth",
    serverEnv.AUTH_RATE_LIMIT_MAX,
    serverEnv.AUTH_RATE_LIMIT_TTL
  );

/** Per user (identifier is `userId:actionName`); authenticated actions. */
export const getUserRateLimit = () =>
  getLimiter(
    "user",
    serverEnv.USER_RATE_LIMIT_MAX,
    serverEnv.USER_RATE_LIMIT_TTL,
    false // no analytics for the per-user limiter (as before)
  );
