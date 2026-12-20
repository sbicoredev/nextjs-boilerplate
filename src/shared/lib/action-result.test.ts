import { describe, expect, it } from "vitest";

import { getActionError, unwrapActionResult } from "./action-result";

describe("getActionError", () => {
  it("is undefined for success and for no result", () => {
    expect(getActionError(undefined)).toBeUndefined();
    expect(getActionError({ data: { ok: true } })).toBeUndefined();
  });

  it("returns the server error when there is one", () => {
    expect(getActionError({ serverError: "Nope" })).toBe("Nope");
  });

  it("gives a generic message for validation errors", () => {
    expect(getActionError({ validationErrors: { fieldErrors: {} } })).toBe(
      "Invalid input."
    );
  });

  it("prefers the server error over validation errors", () => {
    expect(
      getActionError({ serverError: "Server", validationErrors: {} })
    ).toBe("Server");
  });
});

describe("unwrapActionResult", () => {
  it("returns the same object on success", () => {
    const result = { data: 1 };
    expect(unwrapActionResult(result)).toBe(result);
    expect(unwrapActionResult(undefined)).toBeUndefined();
  });

  it("throws a real Error so react-query can roll back / retry", () => {
    expect(() => unwrapActionResult({ serverError: "Boom" })).toThrow(
      new Error("Boom")
    );
    expect(() => unwrapActionResult({ validationErrors: {} })).toThrow(
      "Invalid input."
    );
  });
});
