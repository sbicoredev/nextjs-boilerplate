import { describe, expect, it } from "vitest";

import {
  deleteAccountSchema,
  emailChangeSchema,
  updatePasswordSchema,
  updateProfileSchema,
} from "./profile-schema";

describe("updateProfileSchema", () => {
  it("accepts an empty image or an https URL", () => {
    expect(
      updateProfileSchema.safeParse({ name: "Ann", image: "" }).success
    ).toBe(true);
    expect(
      updateProfileSchema.safeParse({
        name: "Ann",
        image: "https://example.com/a.png",
      }).success
    ).toBe(true);
  });

  it.each(["javascript:alert(1)", "data:text/html,x", "ftp://x.test/a.png"])(
    "rejects non-http image %s",
    (image) => {
      expect(
        updateProfileSchema.safeParse({ name: "Ann", image }).success
      ).toBe(false);
    }
  );
});

describe("updatePasswordSchema", () => {
  it("requires the new passwords to match", () => {
    const ok = updatePasswordSchema.safeParse({
      currentPassword: "Abcdef12",
      newPassword: "Newpass123",
      confirmPassword: "Newpass123",
    });
    const bad = updatePasswordSchema.safeParse({
      currentPassword: "Abcdef12",
      newPassword: "Newpass123",
      confirmPassword: "Newpass124",
    });
    expect(ok.success).toBe(true);
    expect(bad.success).toBe(false);
  });
});

describe("deleteAccountSchema", () => {
  it("allows a missing password (OAuth-only accounts)", () => {
    expect(deleteAccountSchema.safeParse({}).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ password: "x" }).success).toBe(true);
  });

  it("does not accept a client-supplied token any more", () => {
    // `token` is better-auth's emailed-deletion token; passing the session
    // token there made every delete fail. Unknown keys are stripped.
    const parsed = deleteAccountSchema.parse({ password: "x", token: "abc" });
    expect(parsed).toEqual({ password: "x" });
  });
});

describe("emailChangeSchema", () => {
  // One schema serves both steps of the email change (code from the current
  // address, then code from the new one).
  it.each([
    [{ newEmail: "a@b.co", otp: "123456" }, true],
    [{ newEmail: "a@b.co", otp: "12345" }, false],
    [{ newEmail: "a@b.co", otp: "12345a" }, false],
    [{ newEmail: "bad", otp: "123456" }, false],
  ])("%j -> valid: %s", (input, valid) => {
    expect(emailChangeSchema.safeParse(input).success).toBe(valid);
  });
});

describe("updatePasswordSchema (existing-password rules)", () => {
  it("accepts a current password that no longer meets today's policy", () => {
    // A password set under an older, weaker policy must still be usable as the
    // "current password"; the server decides if it's correct.
    const result = updatePasswordSchema.safeParse({
      currentPassword: "weak",
      newPassword: "Newpass123",
      confirmPassword: "Newpass123",
    });
    expect(result.success).toBe(true);
  });

  it("still enforces the policy on the NEW password and reports a mismatch on confirmPassword", () => {
    const weakNew = updatePasswordSchema.safeParse({
      currentPassword: "x",
      newPassword: "weak",
      confirmPassword: "weak",
    });
    expect(weakNew.success).toBe(false);

    const mismatch = updatePasswordSchema.safeParse({
      currentPassword: "x",
      newPassword: "Newpass123",
      confirmPassword: "Newpass124",
    });
    expect(mismatch.error?.issues[0]).toMatchObject({
      message: "Passwords don't match",
      path: ["confirmPassword"],
    });
  });
});
