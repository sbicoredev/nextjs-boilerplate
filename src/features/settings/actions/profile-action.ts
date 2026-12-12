"use server";

import { headers } from "next/headers";

import { rateLimitedAuthenticatedAction } from "~/server/actions/client";

import {
  changeEmailSchema,
  deleteAccountSchema,
  requestEmailChangeSchema,
  updatePasswordSchema,
  updateProfileSchema,
} from "../schemas/profile-schema";
import {
  changeEmail,
  changePassword,
  deleteAccount,
  requestEmailChange,
  sendCurrentEmailOtp,
  updateProfile,
} from "../server/profile-service";

export const updateProfileAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "updateProfileAction" })
  .inputSchema(updateProfileSchema)
  .action(
    async ({ parsedInput }) => await updateProfile(parsedInput, await headers())
  );

export const changePasswordAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "changePasswordAction" })
  .inputSchema(updatePasswordSchema)
  .action(
    async ({ parsedInput }) =>
      await changePassword(parsedInput, await headers())
  );

export const deleteAccountAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "deleteAccountAction" })
  .inputSchema(deleteAccountSchema)
  .action(
    async ({ parsedInput }) => await deleteAccount(parsedInput, await headers())
  );

export const sendCurrentEmailCodeAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "sendCurrentEmailCodeAction" })
  .action(
    async ({ ctx }) =>
      await sendCurrentEmailOtp(ctx.user.email, await headers())
  );

export const requestEmailChangeAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "requestEmailChangeAction" })
  .inputSchema(requestEmailChangeSchema)
  .action(
    async ({ parsedInput }) =>
      await requestEmailChange(parsedInput, await headers())
  );

export const changeEmailAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "changeEmailAction" })
  .inputSchema(changeEmailSchema)
  .action(
    async ({ parsedInput }) => await changeEmail(parsedInput, await headers())
  );
