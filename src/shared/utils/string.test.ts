import { describe, expect, it } from "vitest";

import { toTitleCase } from "./string";

describe("toTitleCase", () => {
  it("capitalises every word", () => {
    expect(toTitleCase("hello world")).toBe("Hello World");
  });
  it("handles empty string", () => {
    expect(toTitleCase("")).toBe("");
  });
});
