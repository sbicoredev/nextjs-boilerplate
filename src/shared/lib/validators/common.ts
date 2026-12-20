import z from "zod";

export const emailValidator = z.email("Enter a valid email address");

/** Policy for NEW passwords (sign-up, reset, change). */
export const passwordValidator = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(64, "Password must not be greater than 64 characters.")
  .regex(/[A-Z]/u, "Password must include an uppercase letter")
  .regex(/[0-9]/u, "Password must include a number");

/**
 * An EXISTING password (sign-in, "current password"). Deliberately not
 * `passwordValidator`: the policy can change over time, and applying today's
 * rules to a password set under yesterday's would lock people out before the
 * server even checks it. The server is the only judge of correctness here.
 */
export const existingPasswordValidator = z
  .string()
  .min(1, "Enter your password")
  .max(64, "Password is too long");

/** One-time code emailed by better-auth (otpLength: 6). Used everywhere. */
export const otpValidator = z
  .string()
  .trim()
  .regex(/^\d{6}$/u, "Enter the 6 digit code");

export const PASSWORDS_DONT_MATCH = "Passwords don't match";

export const confirmPasswordSchema = z
  .object({
    password: passwordValidator,
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: PASSWORDS_DONT_MATCH,
    path: ["confirmPassword"],
  });
