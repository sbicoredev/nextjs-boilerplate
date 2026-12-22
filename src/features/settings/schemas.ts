import { z } from "zod";

import {
  AVATAR_MAX_BYTES,
  AVATAR_MAX_MB,
  PASSWORD_INPUT_MAX,
} from "~/constants/limits";
import {
  emailValidator,
  nameValidator,
  otpValidator,
  PASSWORDS_DONT_MATCH,
  passwordValidator,
} from "~/lib/validators/common";

export const updateProfileSchema = z.object({
  name: nameValidator,
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updatePasswordSchema = z
  .object({
    // Not the strength rules: an older password may predate them.
    currentPassword: z
      .string()
      .min(1, "Enter your current password")
      .max(PASSWORD_INPUT_MAX),
    newPassword: passwordValidator,
    // Only has to equal `newPassword` (see confirmPasswordSchema).
    confirmPassword: z.string(),
  })
  .refine(
    ({ newPassword, confirmPassword }) => newPassword === confirmPassword,
    {
      message: PASSWORDS_DONT_MATCH,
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

/**
 * Both steps of an email change take the same input and differ only in WHICH
 * address's code is entered:
 *  1. code from the CURRENT address proves ownership; a code is then sent to
 *     the new address.
 *  2. code from the NEW address completes the change.
 */
export const emailChangeSchema = z.object({
  newEmail: emailValidator,
  otp: otpValidator,
});
export type EmailChangeInput = z.infer<typeof emailChangeSchema>;

export const sessionIdSchema = z.object({
  sessionId: z.string().min(1),
});

/**
 * The avatar arrives as `FormData`. This is a first check on size only; the
 * bytes are inspected and re-encoded in server/storage/avatars.ts.
 */
export const avatarUploadSchema = z
  .instanceof(FormData)
  .transform((data) => data.get("file"))
  .pipe(
    z
      .instanceof(File, { error: "Choose an image." })
      .refine(
        (file) => file.size <= AVATAR_MAX_BYTES,
        `Choose an image of ${AVATAR_MAX_MB} MB or less.`
      )
  );
