"use server";

import { revalidatePath } from "next/cache";

import { rateLimitedAuthenticatedAction } from "~/server/actions/client";

import { notificationIdSchema, updatePreferencesSchema } from "../schemas";
import {
  deleteNotification,
  getNotificationSummary,
  markAllNotificationsRead,
  markNotificationRead,
  updatePreferences,
} from "../server/notification-service";

export const listNotificationsAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "listNotificationsAction" })
  .action(async ({ ctx }) => getNotificationSummary(ctx.user.id));

export const markNotificationReadAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "markNotificationReadAction" })
  .inputSchema(notificationIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    await markNotificationRead(ctx.user.id, parsedInput.id);
  });

export const markAllNotificationsReadAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "markAllNotificationsReadAction" })
  .action(async ({ ctx }) => {
    await markAllNotificationsRead(ctx.user.id);
  });

export const deleteNotificationAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "deleteNotificationAction" })
  .inputSchema(notificationIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    await deleteNotification(ctx.user.id, parsedInput.id);
  });

export const updatePreferencesAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "updatePreferencesAction" })
  .inputSchema(updatePreferencesSchema)
  .action(async ({ parsedInput, ctx }) => {
    const preferences = await updatePreferences(ctx.user.id, parsedInput);
    revalidatePath("/dashboard/settings/notifications");
    return preferences;
  });
