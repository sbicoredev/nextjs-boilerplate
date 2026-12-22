// @vitest-environment node
import { describe, expect, it } from "vitest";

import { isExposedAuthEndpoint, redactSessionToken } from "./http-surface";

describe("isExposedAuthEndpoint", () => {
  it.each([
    ["GET", "/api/auth/get-session"],
    ["POST", "/api/auth/sign-in/social"],
    ["GET", "/api/auth/callback/google"],
    ["POST", "/api/auth/callback/apple"],
    ["GET", "/api/auth/error"],
    ["POST", "/api/auth/sign-out"],
  ])("allows %s %s", (method, path) => {
    expect(isExposedAuthEndpoint(method, path)).toBe(true);
  });

  it.each([
    ["POST", "/api/auth/sign-up/email"],
    ["POST", "/api/auth/sign-in/email"],
    ["POST", "/api/auth/update-user"],
    ["POST", "/api/auth/change-password"],
    ["POST", "/api/auth/delete-user"],
    ["GET", "/api/auth/list-sessions"],
    ["GET", "/api/auth/admin/list-users"],
    ["POST", "/api/auth/admin/set-role"],
    ["POST", "/api/auth/get-session"],
    ["GET", "/api/auth/sign-out"],
    ["GET", "/api/auth/get-session/"],
    ["GET", "/api/auth/callback/google/extra"],
    ["GET", "/api/auth/callback/%2e%2e"],
  ])("blocks %s %s", (method, path) => {
    expect(isExposedAuthEndpoint(method, path)).toBe(false);
  });
});

describe("redactSessionToken", () => {
  it("removes the token and keeps the rest, including cookies", async () => {
    const headers = new Headers({ "content-type": "application/json" });
    headers.append("set-cookie", "a=1");
    headers.append("set-cookie", "b=2");
    const response = await redactSessionToken(
      new Response(
        JSON.stringify({
          session: { id: "s1", token: "secret" },
          user: { id: "u1" },
        }),
        { headers }
      )
    );
    expect(await response.json()).toEqual({
      session: { id: "s1" },
      user: { id: "u1" },
    });
    expect(response.headers.getSetCookie()).toEqual(["a=1", "b=2"]);
  });

  it.each(["null", "not json"])("passes through a %s body", async (body) => {
    const response = new Response(body);
    expect(await redactSessionToken(response)).toBe(response);
  });
});
