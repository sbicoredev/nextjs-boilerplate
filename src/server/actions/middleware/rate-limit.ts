import type { Ratelimit } from "@upstash/ratelimit";
import { createMiddleware } from "next-safe-action";

import { ErrorMessage } from "~/constants/error-message";
import { serverEnv } from "~/env/server";
import { getIP } from "~/server/get-ip";
import { checkRateLimit } from "~/server/rate-limit/check";
import {
  getAuthRoutesRateLimit,
  getGeneralRateLimit,
  getUserRateLimit,
} from "~/server/rate-limit/policies";

import { ActionError } from "../action-error";

/**
 * Builds an action middleware that rate limits by `getIdentifier`. One
 * implementation, so the "rate limited" and "backend down" outcomes read the
 * same on every action. Limiters are resolved per call (lazily).
 */
export const createRateLimitMiddleware = (
  getLimiter: () => Ratelimit,
  getIdentifier: (ctx: {
    actionName?: string;
    userId?: string;
  }) => Promise<string> | string
) =>
  createMiddleware<{ metadata: { actionName: string } }>().define(
    async ({ next, metadata, ctx }) => {
      if (serverEnv.RATE_LIMIT_ENABLED) {
        const identifier = await getIdentifier({
          actionName: metadata?.actionName,
          userId: (ctx as { user?: { id: string } } | undefined)?.user?.id,
        });
        const outcome = await checkRateLimit(getLimiter(), identifier);
        if (!outcome.ok) {
          throw new ActionError(
            outcome.reason === "backend_unavailable"
              ? ErrorMessage.rateLimit.unavailable
              : ErrorMessage.rateLimit.tooManyRequest
          );
        }
      }
      return next();
    }
  );

export const generalRateLimitMiddleware = createRateLimitMiddleware(
  getGeneralRateLimit,
  () => getIP()
);

export const authRoutesRateLimitMiddleware = createRateLimitMiddleware(
  getAuthRoutesRateLimit,
  () => getIP()
);

/** Must run after the auth middleware: needs `ctx.user`. */
export const userRateLimitMiddleware = createRateLimitMiddleware(
  getUserRateLimit,
  ({ userId, actionName }) =>
    `${userId ?? "anonymous"}:${actionName ?? "action"}`
);
