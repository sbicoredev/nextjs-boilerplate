import "server-only";

import { reportError } from "~/lib/error-reporter";

import { FAIL_MODE } from "./check";
import { getRedis } from "./policies";

/**
 * Atomic fixed-window counter. INCR + EXPIRE run inside one Lua script so a
 * crash between the two commands can never leave a counter without a TTL
 * (which would lock that key out forever), and the TTL is re-armed if it is
 * ever found missing.
 */
const CONSUME_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return { count, ttl }
`;

/**
 * better-auth's own rate limiter (see `rateLimit` in server/auth/better-auth.ts)
 * only covers /api/auth/* requests, which `proxy.ts` deliberately does not
 * match. It defaults to per-process memory, which is useless with more than
 * one instance, so it is pointed at the same Redis as the rest of the app.
 *
 * Shape follows `BetterAuthRateLimitStorage.consume` (better-auth >= 1.7).
 */
export const betterAuthRateLimitStorage = {
  async consume(key: string, rule: { window: number; max: number }) {
    try {
      const [count, ttl] = await getRedis().eval<[string], [number, number]>(
        CONSUME_SCRIPT,
        [`@ratelimit/better-auth/${key}`],
        [String(rule.window)]
      );
      if (count > rule.max) {
        return { allowed: false, retryAfter: ttl > 0 ? ttl : rule.window };
      }
      return { allowed: true, retryAfter: null };
    } catch (error) {
      reportError(error, { scope: "rate-limit", store: "better-auth" });
      // Same single fail-mode as the rest of the app (see check.ts).
      return FAIL_MODE === "open"
        ? { allowed: true, retryAfter: null }
        : { allowed: false, retryAfter: rule.window };
    }
  },
};
