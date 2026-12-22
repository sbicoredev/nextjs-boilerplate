import { describe, expect, it } from "vitest";

import { visibleNav } from "./visible-nav";

const titles = (role: string | null) =>
  visibleNav(role).flatMap((group) => group.items.map((item) => item.title));

describe("visibleNav", () => {
  it("lists the admin pages for admins", () => {
    expect(titles("admin")).toEqual(
      expect.arrayContaining(["Users", "Permissions"])
    );
  });

  it.each(["user", null])("hides them for role %s", (role) => {
    expect(titles(role)).toEqual(["Dashboard", "Settings"]);
  });
});
