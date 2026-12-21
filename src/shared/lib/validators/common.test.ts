import { describe, expect, it } from "vitest";

import {
  confirmPasswordSchema,
  emailValidator,
  existingPasswordValidator,
  otpValidator,
  PASSWORDS_DONT_MATCH,
  passwordValidator,
} from "./common";

describe("passwordValidator", () => {
  it.each([
    ["Abcdef12", true],
    ["Str0ngPassword", true],
    ["short1A", false], // < 8
    ["alllowercase1", false], // no uppercase
    ["NoDigitsHere", false], // no number
    [`A1${"x".repeat(63)}`, false], // 65 chars, > 64
  ])("%s -> valid: %s", (value, valid) => {
    expect(passwordValidator.safeParse(value).success).toBe(valid);
  });
});

describe("emailValidator", () => {
  it("accepts a normal address and rejects junk", () => {
    expect(emailValidator.safeParse("a@b.co").success).toBe(true);
    expect(emailValidator.safeParse("not-an-email").success).toBe(false);
  });
});

describe("confirmPasswordSchema", () => {
  it("rejects mismatched passwords on confirmPassword", () => {
    const result = confirmPasswordSchema.safeParse({
      password: "Abcdef12",
      confirmPassword: "Abcdef13",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });
});

describe("existingPasswordValidator", () => {
  it("only requires something to be entered (the server checks correctness)", () => {
    expect(existingPasswordValidator.safeParse("weak").success).toBe(true);
    expect(existingPasswordValidator.safeParse("").success).toBe(false);
    expect(existingPasswordValidator.safeParse("x".repeat(129)).success).toBe(
      false
    );
  });
});

describe("otpValidator", () => {
  it.each([
    ["123456", true],
    [" 123456 ", true], // trimmed
    ["12345", false],
    ["1234567", false],
    ["abcdef", false],
  ])("%j -> valid: %s", (value, valid) => {
    expect(otpValidator.safeParse(value).success).toBe(valid);
  });
});

describe("confirmPasswordSchema message", () => {
  it("uses the shared mismatch message", () => {
    const result = confirmPasswordSchema.safeParse({
      password: "Abcdef12",
      confirmPassword: "nope",
    });
    expect(result.error?.issues[0]?.message).toBe(PASSWORDS_DONT_MATCH);
  });
});
