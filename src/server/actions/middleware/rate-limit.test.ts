import { beforeEach, describe, expect, it, vi } from "vitest";

import { ErrorMessage } from "~/constants/error-message";

import {
  authRoutesRateLimitMiddleware,
  generalRateLimitMiddleware,
  userRateLimitMiddleware,
} from "./rate-limit";

const mocks = vi.hoisted(() => ({
  env: { RATE_LIMIT_ENABLED: true },
  checkRateLimit: vi.fn(),
  getIP: vi.fn(async () => "1.2.3.4"),
  general: { name: "general" },
  auth: { name: "auth" },
  user: { name: "user" },
}));

vi.mock("~/env/server", () => ({ serverEnv: mocks.env }));
vi.mock("~/server/rate-limit/check", () => ({
  checkRateLimit: mocks.checkRateLimit,
}));
vi.mock("~/server/get-ip", () => ({ getIP: mocks.getIP }));
vi.mock("~/server/rate-limit/policies", () => ({
  getGeneralRateLimit: () => mocks.general,
  getAuthRoutesRateLimit: () => mocks.auth,
  getUserRateLimit: () => mocks.user,
}));

type Runnable = (args: {
  next: () => Promise<unknown>;
  metadata: { actionName: string };
  ctx: unknown;
}) => Promise<unknown>;

const run = (
  middleware: unknown,
  ctx: unknown = {},
  actionName = "someAction"
) => {
  const next = vi.fn(async () => "next-result");
  const promise = (middleware as Runnable)({
    next,
    metadata: { actionName },
    ctx,
  });
  return { next, promise };
};

beforeEach(() => {
  mocks.env.RATE_LIMIT_ENABLED = true;
  mocks.checkRateLimit.mockReset();
  mocks.checkRateLimit.mockResolvedValue({ ok: true });
});

describe("rate-limit middlewares", () => {
  it("lets the action run when under the limit", async () => {
    const { next, promise } = run(generalRateLimitMiddleware);
    await expect(promise).resolves.toBe("next-result");
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("general and auth limit by client IP, each with its own limiter", async () => {
    await run(generalRateLimitMiddleware).promise;
    await run(authRoutesRateLimitMiddleware).promise;
    expect(mocks.checkRateLimit).toHaveBeenNthCalledWith(
      1,
      mocks.general,
      "1.2.3.4"
    );
    expect(mocks.checkRateLimit).toHaveBeenNthCalledWith(
      2,
      mocks.auth,
      "1.2.3.4"
    );
  });

  it("per-user limits by user AND action, so a poll can't starve a form submit", async () => {
    await run(
      userRateLimitMiddleware,
      { user: { id: "u1" } },
      "listNotificationsAction"
    ).promise;
    await run(
      userRateLimitMiddleware,
      { user: { id: "u1" } },
      "updateProfileAction"
    ).promise;
    expect(mocks.checkRateLimit).toHaveBeenNthCalledWith(
      1,
      mocks.user,
      "u1:listNotificationsAction"
    );
    expect(mocks.checkRateLimit).toHaveBeenNthCalledWith(
      2,
      mocks.user,
      "u1:updateProfileAction"
    );
  });

  it("says 'too many requests' when rate limited and does not run the action", async () => {
    mocks.checkRateLimit.mockResolvedValue({
      ok: false,
      reason: "rate_limited",
      result: {},
    });
    const { next, promise } = run(generalRateLimitMiddleware);
    await expect(promise).rejects.toThrow(
      ErrorMessage.rateLimit.tooManyRequest
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("says 'unavailable' (not 'too many requests') when the backend is down, and still fails closed", async () => {
    mocks.checkRateLimit.mockResolvedValue({
      ok: false,
      reason: "backend_unavailable",
    });
    const { next, promise } = run(authRoutesRateLimitMiddleware);
    await expect(promise).rejects.toThrow(ErrorMessage.rateLimit.unavailable);
    expect(next).not.toHaveBeenCalled();
  });

  it("is skipped entirely when rate limiting is disabled", async () => {
    mocks.env.RATE_LIMIT_ENABLED = false;
    const { next, promise } = run(generalRateLimitMiddleware);
    await expect(promise).resolves.toBe("next-result");
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
  });
});
