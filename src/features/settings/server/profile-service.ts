import "server-only";

import { auth } from "~/server/auth/better-auth";

import type {
  ChangeEmailInput,
  DeleteAccountInput,
  RequestEmailChangeInput,
  UpdatePasswordInput,
  UpdateProfileInput,
} from "../schemas/profile-schema";

export async function updateProfile(
  input: UpdateProfileInput,
  headers: Headers
) {
  return await auth.api.updateUser({
    headers,
    body: input,
  });
}

export async function changePassword(
  input: UpdatePasswordInput,
  headers: Headers
) {
  return await auth.api.changePassword({
    headers,
    body: { ...input, revokeOtherSessions: true },
  });
}

export async function deleteAccount(
  input: DeleteAccountInput,
  headers: Headers
) {
  return await auth.api.deleteUser({
    headers,
    body: input,
  });
}

/** Sends the "current address" code that authorizes starting an email change.
 * Takes the address from the session, never from client input. */
export async function sendCurrentEmailOtp(email: string, headers: Headers) {
  return await auth.api.sendVerificationOTP({
    headers,
    body: { email, type: "email-verification" },
  });
}

export async function requestEmailChange(
  input: RequestEmailChangeInput,
  headers: Headers
) {
  return await auth.api.requestEmailChangeEmailOTP({
    headers,
    body: input,
  });
}

export async function changeEmail(input: ChangeEmailInput, headers: Headers) {
  return await auth.api.changeEmailEmailOTP({
    headers,
    body: input,
  });
}
