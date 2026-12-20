import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  Ratelimit: vi.fn(),
  slidingWindow: vi.fn((max: number, window: string) => ({ max, window })),
  fromEnv: vi.fn(() => ({ redis: true })),
  env: {
    RATE_LIMIT_MAX: 120,
    RATE_LIMIT_TTL: 60,
    AUTH_RATE_LIMIT_MAX: 10,
    AUTH_RATE_LIMIT_TTL: 60,
    USER_RATE_LIMIT_MAX: 60,
    USER_RATE_LIMIT_TTL: 60,
  },
}));

vi.mock("@upstash/ratelimit", () => {
  const Ratelimit = Object.assign(mocks.Ratelimit, {
    slidingWindow: mocks.slidingWindow,
  });
  return { Ratelimit };
});
vi.mock("@upstash/redis", () => ({ Redis: { fromEnv: mocks.fromEnv } }));
vi.mock("~/env/server", () => ({ serverEnv: mocks.env }));

describe("rate-limit policies", () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.Ratelimit.mockClear();
    mocks.fromEnv.mockClear();
    mocks.slidingWindow.mockClear();
  });

  it("builds nothing at import time (Redis and limiters are lazy)", async () => {
    await import("./policies");
    expect(mocks.fromEnv).not.toHaveBeenCalled();
    expect(mocks.Ratelimit).not.toHaveBeenCalled();
  });

  it("creates each limiter once and reuses it (it used to build one per call for users)", async () => {
    const { getUserRateLimit, getGeneralRateLimit } = await import(
      "./policies"
    );
    const a = getUserRateLimit();
    const b = getUserRateLimit();
    expect(a).toBe(b);
    getGeneralRateLimit();
    getGeneralRateLimit();
    expect(mocks.Ratelimit).toHaveBeenCalledTimes(2);
    expect(mocks.fromEnv).toHaveBeenCalledTimes(1);
  });

  it("reads its numbers from the env", async () => {
    const { getGeneralRateLimit, getAuthRoutesRateLimit, getUserRateLimit } =
      await import("./policies");
    getGeneralRateLimit();
    getAuthRoutesRateLimit();
    getUserRateLimit();
    expect(mocks.slidingWindow.mock.calls).toEqual([
      [120, "60 s"],
      [10, "60 s"],
      [60, "60 s"],
    ]);
  });

  it("uses a distinct prefix per policy so counters never mix", async () => {
    const { getGeneralRateLimit, getAuthRoutesRateLimit, getUserRateLimit } =
      await import("./policies");
    getGeneralRateLimit();
    getAuthRoutesRateLimit();
    getUserRateLimit();
    const prefixes = mocks.Ratelimit.mock.calls.map((c) => c[0].prefix);
    expect(new Set(prefixes).size).toBe(3);
  });
});
