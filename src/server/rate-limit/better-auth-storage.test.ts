import { beforeEach, describe, expect, it, vi } from "vitest";

const evalMock = vi.fn();
const reportError = vi.fn();
vi.mock("./policies", () => ({ getRedis: () => ({ eval: evalMock }) }));
vi.mock("~/lib/error-reporter", () => ({ reportError }));

const { betterAuthRateLimitStorage } = await import("./better-auth-storage");

describe("betterAuthRateLimitStorage.consume", () => {
  beforeEach(() => {
    evalMock.mockReset();
    reportError.mockReset();
  });

  it("allows requests up to max and keys by the better-auth key", async () => {
    evalMock.mockResolvedValue([3, 8]);
    const out = await betterAuthRateLimitStorage.consume("1.2.3.4|/sign-in", {
      window: 10,
      max: 3,
    });
    expect(out).toEqual({ allowed: true, retryAfter: null });
    const [, keys, args] = evalMock.mock.calls[0] ?? [];
    expect(keys).toEqual(["@ratelimit/better-auth/1.2.3.4|/sign-in"]);
    expect(args).toEqual(["10"]);
  });

  it("blocks once over max and returns the TTL as retryAfter", async () => {
    evalMock.mockResolvedValue([4, 7]);
    const out = await betterAuthRateLimitStorage.consume("k", {
      window: 10,
      max: 3,
    });
    expect(out).toEqual({ allowed: false, retryAfter: 7 });
  });

  it("falls back to the window when the TTL is unusable", async () => {
    evalMock.mockResolvedValue([9, -1]);
    const out = await betterAuthRateLimitStorage.consume("k", {
      window: 10,
      max: 3,
    });
    expect(out).toEqual({ allowed: false, retryAfter: 10 });
  });

  it("fails closed (and reports) when Redis is unreachable", async () => {
    evalMock.mockRejectedValue(new Error("boom"));
    const out = await betterAuthRateLimitStorage.consume("k", {
      window: 10,
      max: 3,
    });
    expect(reportError).toHaveBeenCalledOnce();
    expect(out.allowed).toBe(false);
  });
});
