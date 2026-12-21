"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import z from "zod";

import { rateLimitedAuthenticatedAction } from "~/server/actions/client";

import {
  deleteAccountSchema,
  emailChangeSchema,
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

export const uploadAvatarAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "uploadAvatarAction" })
  .inputSchema(z.instanceof(FormData))
  // biome-ignore lint/suspicious/useAwait: next-safe-action needs a Promise; the storage call that will `await` here is not implemented yet.
  .action(async () => {
    // const file = parsedInput.get("file");
    // Size and content are checked in setAvatar.
    // implement storage file upload
    revalidatePath("/dashboard", "layout");
  });

export const removeAvatarAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "removeAvatarAction" })
  // biome-ignore lint/suspicious/useAwait: next-safe-action needs a Promise; the storage call that will `await` here is not implemented yet.
  .action(async () => {
    // implement storage file remove
    revalidatePath("/dashboard", "layout");
  });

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
  .inputSchema(emailChangeSchema)
  .action(
    async ({ parsedInput }) =>
      await requestEmailChange(parsedInput, await headers())
  );

export const changeEmailAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "changeEmailAction" })
  .inputSchema(emailChangeSchema)
  .action(
    async ({ parsedInput }) => await changeEmail(parsedInput, await headers())
  );
