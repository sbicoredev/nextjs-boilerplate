// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { getCurrentSession } from "./get-current-session";

const mocks = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("./better-auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("../get-ip", () => ({
  getAuthHeaders: async () => new Headers({ cookie: "token=before-rotation" }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ toString: () => "token=after-rotation" }),
}));

describe("getCurrentSession", () => {
  it("reads a cookie that was rotated earlier in the same request", async () => {
    mocks.getSession.mockResolvedValue(null);
    expect(await getCurrentSession()).toBeNull();
    const [{ headers }] = mocks.getSession.mock.calls[0] as [
      { headers: Headers },
    ];
    expect(headers.get("cookie")).toBe("token=after-rotation");
  });

  it("returns the user and the session id, never the token", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "u1", name: "Ann", email: "a@example.com", role: "user" },
      session: { id: "s1", token: "secret" },
    });
    const result = await getCurrentSession();
    expect(result?.sessionId).toBe("s1");
    expect(JSON.stringify(result)).not.toContain("secret");
  });
});
