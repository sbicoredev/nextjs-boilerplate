import "server-only";

import { ActionError } from "~/server/actions/action-error";

import type { UpdatePreferencesInput } from "../schemas";
import type {
  NotificationAction,
  NotificationItem,
  NotificationPreferences,
  NotificationSummary,
} from "../types";
// biome-ignore lint/performance/noNamespaceImport: repository functions read as `repository.x()` at call sites, which keeps the data-access layer visible.
import * as repository from "./repository";

const LIST_LIMIT = 50;

function toItem(row: repository.NotificationRow): NotificationItem {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    actions: row.actions ?? [],
  };
}

/** Latest notifications plus the total unread count (not just the page). */
export async function getNotificationSummary(
  userId: string
): Promise<NotificationSummary> {
  const [rows, unreadCount] = await Promise.all([
    repository.listByUser(userId, LIST_LIMIT),
    repository.countUnread(userId),
  ]);
  return { items: rows.map(toItem), unreadCount };
}

/**
 * Create a notification for a user from server code, e.g.
 *   await createNotification(user.id, { title: "...", body: "..." });
 * There is deliberately no client-facing action for this.
 */
export async function createNotification(
  userId: string,
  input: { title: string; body: string; actions?: NotificationAction[] }
) {
  const [row] = await repository.insert(userId, input);
  return row ? toItem(row) : null;
}

export async function markNotificationRead(userId: string, id: string) {
  const rows = await repository.markRead(userId, id);
  if (rows.length === 0) {
    throw new ActionError("Notification not found.");
  }
}

export async function markAllNotificationsRead(userId: string) {
  await repository.markAllRead(userId);
}

export async function deleteNotification(userId: string, id: string) {
  const rows = await repository.remove(userId, id);
  if (rows.length === 0) {
    throw new ActionError("Notification not found.");
  }
}

const DEFAULT_PREFERENCES: NotificationPreferences = {
  type: "all",
  mobile: false,
  communicationEmails: false,
  socialEmails: true,
  marketingEmails: false,
  securityEmails: true,
};

export async function getPreferences(
  userId: string
): Promise<NotificationPreferences> {
  const row = await repository.findPreferences(userId);
  if (!row) {
    return DEFAULT_PREFERENCES;
  }
  return {
    type: row.type,
    mobile: row.mobile,
    communicationEmails: row.communicationEmails,
    socialEmails: row.socialEmails,
    marketingEmails: row.marketingEmails,
    securityEmails: true,
  };
}

export async function updatePreferences(
  userId: string,
  input: UpdatePreferencesInput
) {
  await repository.upsertPreferences(userId, input);
  return getPreferences(userId);
}
