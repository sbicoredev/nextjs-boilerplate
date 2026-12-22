// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET, POST } from "./route";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock("better-auth/next-js", () => ({
  toNextJsHandler: () => ({ GET: mocks.get, POST: mocks.post }),
}));
vi.mock("~/server/auth/better-auth", () => ({ auth: {} }));
vi.mock("~/server/get-ip", () => ({
  withClientIp: (headers: Headers) => new Headers(headers),
}));

/**
 * What Next passes to a route handler behaves like a Request but is not a
 * native instance, so `new Request(it)` throws.
 */
const nextLikeRequest = (path: string, init?: RequestInit) => {
  const real = new Request(`http://localhost:3000${path}`, init);
  return {
    url: real.url,
    method: real.method,
    headers: real.headers,
    arrayBuffer: () => real.arrayBuffer(),
  } as Request;
};

beforeEach(() => {
  mocks.get.mockReset();
  mocks.post.mockReset();
});

describe("/api/auth route", () => {
  it("answers 404 without calling better-auth for a closed endpoint", async () => {
    const response = await POST(
      nextLikeRequest("/api/auth/sign-up/email", { method: "POST" })
    );
    expect(response.status).toBe(404);
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("strips the session token from get-session", async () => {
    mocks.get.mockResolvedValue(
      Response.json({ session: { id: "s1", token: "secret" } })
    );
    const response = await GET(nextLikeRequest("/api/auth/get-session"));
    expect(await response.text()).not.toContain("secret");
  });

  it("forwards a POST body to better-auth", async () => {
    mocks.post.mockImplementation(async (request: Request) =>
      Response.json(await request.json())
    );
    const response = await POST(
      nextLikeRequest("/api/auth/sign-in/social", {
        method: "POST",
        body: JSON.stringify({ provider: "google" }),
      })
    );
    expect(await response.json()).toEqual({ provider: "google" });
  });
});
