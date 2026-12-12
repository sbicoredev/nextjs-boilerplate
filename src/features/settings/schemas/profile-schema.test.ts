import { describe, expect, it } from "vitest";

import {
  changeEmailSchema,
  deleteAccountSchema,
  requestEmailChangeSchema,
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

describe("email change schemas", () => {
  it("need a 6 digit numeric code and a valid email", () => {
    expect(
      requestEmailChangeSchema.safeParse({ newEmail: "a@b.co", otp: "123456" })
        .success
    ).toBe(true);
    expect(
      requestEmailChangeSchema.safeParse({ newEmail: "a@b.co", otp: "12345" })
        .success
    ).toBe(false);
    expect(
      changeEmailSchema.safeParse({ newEmail: "a@b.co", otp: "12345a" }).success
    ).toBe(false);
    expect(
      changeEmailSchema.safeParse({ newEmail: "bad", otp: "123456" }).success
    ).toBe(false);
  });
});
