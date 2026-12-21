import type { UserWithRole } from "better-auth/plugins";
import { describe, expect, it } from "vitest";

import { mapAuthUser, toUserRole } from "./utils";

describe("toUserRole", () => {
  it.each([
    ["admin", "admin"],
    ["user", "user"],
    [null, "user"], // nullable column / pre-admin-plugin rows
    [undefined, "user"],
    ["superuser", "user"], // unknown -> least privilege
    ["ADMIN", "user"], // case-sensitive on purpose
    ["", "user"],
  ])("%j -> %s", (input, expected) => {
    expect(toUserRole(input)).toBe(expected);
  });
});

describe("mapAuthUser", () => {
  const base = {
    id: "u1",
    name: "Ada",
    email: "ada@example.com",
    image: undefined,
    banned: undefined,
  };
  const user = (role: unknown) =>
    ({ ...base, role }) as unknown as UserWithRole;

  it("never lets a null/unknown role through (AuthUser.role is not nullable)", () => {
    expect(mapAuthUser(user(null)).role).toBe("user");
  });

  it("normalises optional fields (image to null, banned to false)", () => {
    expect(mapAuthUser(user("admin"))).toEqual({
      id: "u1",
      name: "Ada",
      email: "ada@example.com",
      image: null,
      role: "admin",
      banned: false,
    });
  });
});
