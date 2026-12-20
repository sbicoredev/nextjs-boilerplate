import { describe, expect, it } from "vitest";

import { AUTH_ROUTES } from "~/constants/auth";

import { isAuthPath, isProtectedPath } from "./route-matching";

describe("isAuthPath", () => {
  it.each(Object.values(AUTH_ROUTES))("%s is an auth page", (route) => {
    expect(isAuthPath(route)).toBe(true);
  });

  it.each([
    "/",
    "/dashboard",
    "/authors",
    "/auth",
    "/auth/anything",
    "/signin/x",
  ])("%s is not (exact match only, no prefix matching)", (path) => {
    expect(isAuthPath(path)).toBe(false);
  });
});

describe("isProtectedPath", () => {
  it.each([
    "/dashboard",
    "/dashboard/",
    "/dashboard/users",
    "/dashboard/settings/security",
  ])("%s is protected", (path) => {
    expect(isProtectedPath(path)).toBe(true);
  });

  it.each(["/", "/signin", "/dashboard-foo", "/dashboards", "/api/dashboard"])(
    "%s is public",
    (path) => {
      expect(isProtectedPath(path)).toBe(false);
    }
  );
});
