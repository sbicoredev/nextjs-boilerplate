import { z } from "zod";

import { emailValidator, passwordValidator } from "~/lib/validators/common";

export const updateProfileSchema = z.object({
  name: z.string().min(2).max(30),
  // Empty (no picture) or an http(s) URL; never javascript:/data: etc.
  image: z.union([z.literal(""), z.url({ protocol: /^https?$/u })]),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updatePasswordSchema = z
  .object({
    currentPassword: passwordValidator,
    newPassword: passwordValidator,
    confirmPassword: passwordValidator,
  })
  .refine(
    ({ newPassword, confirmPassword }) => newPassword === confirmPassword,
    {
      message: "Password not matched",
      path: ["confirmPassword"],
    }
  );
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;

/**
 * `password` is optional on purpose: accounts created through Google/GitHub
 * have no password, and better-auth then falls back to requiring a session
 * younger than `session.freshAge` (1 day). A wrong or missing credential
 * is rejected server-side either way.
 */
export const deleteAccountSchema = z.object({
  password: z.string().max(128).optional(),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/u, "Enter the 6 digit code");

/** Step 1: code from the CURRENT address proves ownership, then a code is
 * sent to the new address. */
export const requestEmailChangeSchema = z.object({
  newEmail: emailValidator,
  otp: otpSchema,
});
export type RequestEmailChangeInput = z.infer<typeof requestEmailChangeSchema>;

/** Step 2: code from the NEW address completes the change. */
export const changeEmailSchema = z.object({
  newEmail: emailValidator,
  otp: otpSchema,
});
export type ChangeEmailInput = z.infer<typeof changeEmailSchema>;
