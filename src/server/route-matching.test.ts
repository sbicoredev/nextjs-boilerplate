import { describe, expect, it } from "vitest";

import { isProtectedPath } from "./route-matching";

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
