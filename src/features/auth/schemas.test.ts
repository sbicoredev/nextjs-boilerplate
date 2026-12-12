import { describe, expect, it } from "vitest";

import {
  forgotPasswordSchema,
  resetPasswordSchema,
  sendVerificationOtpSchema,
  signInSchema,
  signUpSchema,
  verifyEmailSchema,
} from "./schemas";

describe("auth schemas", () => {
  it("signIn requires a valid email and password", () => {
    expect(
      signInSchema.safeParse({ email: "a@b.co", password: "Abcdef12" }).success
    ).toBe(true);
    expect(
      signInSchema.safeParse({ email: "nope", password: "Abcdef12" }).success
    ).toBe(false);
  });

  it("signUp needs a 3+ char name and matching passwords", () => {
    const base = {
      email: "a@b.co",
      password: "Abcdef12",
      confirmPassword: "Abcdef12",
    };
    expect(signUpSchema.safeParse({ ...base, name: "Ann" }).success).toBe(true);
    expect(signUpSchema.safeParse({ ...base, name: "Al" }).success).toBe(false);
    expect(
      signUpSchema.safeParse({
        ...base,
        name: "Ann",
        confirmPassword: "Different1",
      }).success
    ).toBe(false);
  });

  it("verifyEmail wants a 6+ char otp", () => {
    expect(
      verifyEmailSchema.safeParse({ otp: "123456", email: "a@b.co" }).success
    ).toBe(true);
    expect(
      verifyEmailSchema.safeParse({ otp: "123", email: "a@b.co" }).success
    ).toBe(false);
  });

  it("sendVerificationOtp only accepts known types", () => {
    expect(
      sendVerificationOtpSchema.safeParse({
        type: "forget-password",
        email: "a@b.co",
      }).success
    ).toBe(true);
    expect(
      sendVerificationOtpSchema.safeParse({
        type: "something-else",
        email: "a@b.co",
      }).success
    ).toBe(false);
  });

  it("forgot/reset password validate the email", () => {
    expect(forgotPasswordSchema.safeParse({ email: "x" }).success).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        email: "a@b.co",
        otp: "123456",
        password: "Abcdef12",
        confirmPassword: "Abcdef12",
      }).success
    ).toBe(true);
  });
});
