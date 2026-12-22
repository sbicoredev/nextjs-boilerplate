"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import z from "zod";

import {
  AUTH_REDIRECT_PATHS,
  EMAIL_OTP_COOKIE,
  SIGNUP_EMAIL_COOKIE,
} from "~/constants/auth";
import { authRoutesActionClient } from "~/server/actions/client";
import { getAuthHeaders } from "~/server/get-ip";
import { getSafeRedirectPath } from "~/utils/safe-redirect";

import {
  forgotPasswordSchema,
  resetPasswordSchema,
  sendVerificationOtpSchema,
  signInSchema,
  signUpSchema,
  verifyEmailSchema,
} from "../schemas";
import {
  requestPasswordResetOtp,
  resetPassword,
  sendVerificationOtp,
  signInWithPassword,
  signUpWithPassword,
  verifyEmailOtp,
} from "../server/auth-service";
import { flowCookieOptions } from "../server/cookies";

export const signInWithPasswordAction = authRoutesActionClient
  .metadata({ actionName: "signInWithPasswordAction" })
  .bindArgsSchemas([z.string().optional()])
  .inputSchema(signInSchema)
  .action(async ({ parsedInput, bindArgsParsedInputs: [redirectTo] }) => {
    const res = await signInWithPassword(parsedInput, await getAuthHeaders());
    if (res.user) {
      // The sign-up flow is definitely over: drop its cookie. This happens
      // here, not in verifyEmailOtpAction, because changing a cookie in a
      // server action re-renders the current page, and /verify-email
      // redirects to /signup when that cookie is missing, which would wipe
      // the "verified" success state the moment it appears.
      (await cookies()).delete(SIGNUP_EMAIL_COOKIE);
      redirect(
        getSafeRedirectPath(redirectTo, AUTH_REDIRECT_PATHS.afterSignIn)
      );
    }
  });

export const signUpWithPasswordAction = authRoutesActionClient
  .metadata({ actionName: "signUpWithPasswordAction" })
  .inputSchema(signUpSchema)
  .action(async ({ parsedInput }) => {
    const cs = await cookies();
    const res = await signUpWithPassword(parsedInput, await getAuthHeaders());
    if (res.user) {
      // after successfull signup request set a cookie for unverified email
      cs.set(SIGNUP_EMAIL_COOKIE, parsedInput.email, flowCookieOptions);

      redirect(AUTH_REDIRECT_PATHS.afterSignUp);
    }
  });

export const verifyEmailOtpAction = authRoutesActionClient
  .metadata({ actionName: "verifyEmailOtpAction" })
  .inputSchema(verifyEmailSchema)
  .action(async ({ parsedInput }) => {
    // Do NOT delete SIGNUP_EMAIL_COOKIE here: see signInWithPasswordAction.
    await verifyEmailOtp(parsedInput, await getAuthHeaders());
  });

export const sendVerificationOtpAction = authRoutesActionClient
  .metadata({ actionName: "sendVerificationOtpAction" })
  .inputSchema(sendVerificationOtpSchema)
  .action(async ({ parsedInput }) =>
    sendVerificationOtp(parsedInput, await getAuthHeaders())
  );

export const requestPasswordResetOtpAction = authRoutesActionClient
  .metadata({ actionName: "requestPasswordResetOtpAction" })
  .inputSchema(forgotPasswordSchema)
  .action(async ({ parsedInput }) => {
    const cs = await cookies();
    const res = await requestPasswordResetOtp(
      parsedInput,
      await getAuthHeaders()
    );
    if (res.success) {
      // after successfull forgot password request set a cookie for email
      cs.set(EMAIL_OTP_COOKIE, parsedInput.email, flowCookieOptions);
      redirect(AUTH_REDIRECT_PATHS.afterRequestResetPass);
    }
  });

export const resetPasswordAction = authRoutesActionClient
  .metadata({ actionName: "resetPasswordAction" })
  .inputSchema(resetPasswordSchema)
  .action(async ({ parsedInput }) => {
    const res = await resetPassword(parsedInput, await getAuthHeaders());
    if (res.success) {
      (await cookies()).delete(EMAIL_OTP_COOKIE);
      redirect(AUTH_REDIRECT_PATHS.afterPassReset);
    }
  });
