"use server";

import { revalidatePath } from "next/cache";

import { rateLimitedAuthenticatedAction } from "~/server/actions/client";
import { getAuthHeaders } from "~/server/get-ip";

import {
  avatarUploadSchema,
  deleteAccountSchema,
  emailChangeSchema,
  updatePasswordSchema,
  updateProfileSchema,
} from "../schemas";
import { removeAvatar, uploadAvatar } from "../server/avatar-service";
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
    async ({ parsedInput }) =>
      await updateProfile(parsedInput, await getAuthHeaders())
  );

export const uploadAvatarAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "uploadAvatarAction" })
  .inputSchema(avatarUploadSchema)
  .action(async ({ parsedInput, ctx }) => {
    await uploadAvatar(ctx.user.id, parsedInput);
    revalidatePath("/dashboard", "layout");
  });

export const removeAvatarAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "removeAvatarAction" })
  .action(async ({ ctx }) => {
    await removeAvatar(ctx.user.id);
    revalidatePath("/dashboard", "layout");
  });

export const changePasswordAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "changePasswordAction" })
  .inputSchema(updatePasswordSchema)
  .action(
    async ({ parsedInput }) =>
      await changePassword(parsedInput, await getAuthHeaders())
  );

export const deleteAccountAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "deleteAccountAction" })
  .inputSchema(deleteAccountSchema)
  .action(
    async ({ parsedInput }) =>
      await deleteAccount(parsedInput, await getAuthHeaders())
  );

export const sendCurrentEmailCodeAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "sendCurrentEmailCodeAction" })
  .action(
    async ({ ctx }) =>
      await sendCurrentEmailOtp(ctx.user.email, await getAuthHeaders())
  );

export const requestEmailChangeAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "requestEmailChangeAction" })
  .inputSchema(emailChangeSchema)
  .action(
    async ({ parsedInput }) =>
      await requestEmailChange(parsedInput, await getAuthHeaders())
  );

export const changeEmailAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "changeEmailAction" })
  .inputSchema(emailChangeSchema)
  .action(
    async ({ parsedInput }) =>
      await changeEmail(parsedInput, await getAuthHeaders())
  );
