import "server-only";

import { and, count, desc, eq } from "drizzle-orm";

import { db } from "~/server/db/client";

import type { NotificationAction } from "../types";
import { notification, notificationPreference } from "./db-schema";

/**
 * Queries only. Every function takes the owning `userId` explicitly and puts
 * it in the WHERE clause, so a caller can never read or change another user's
 * rows by guessing an id.
 */

export type NotificationRow = typeof notification.$inferSelect;
export type PreferenceRow = typeof notificationPreference.$inferSelect;

export function listByUser(userId: string, limit: number) {
  return db
    .select()
    .from(notification)
    .where(eq(notification.userId, userId))
    .orderBy(desc(notification.createdAt))
    .limit(limit);
}

export async function countUnread(userId: string) {
  const [row] = await db
    .select({ value: count() })
    .from(notification)
    .where(
      and(eq(notification.userId, userId), eq(notification.status, "unread"))
    );
  return row?.value ?? 0;
}

export function insert(
  userId: string,
  input: { title: string; body: string; actions?: NotificationAction[] }
) {
  return db
    .insert(notification)
    .values({ userId, ...input })
    .returning();
}

export function markRead(userId: string, id: string) {
  return db
    .update(notification)
    .set({ status: "read" })
    .where(and(eq(notification.userId, userId), eq(notification.id, id)))
    .returning({ id: notification.id });
}

export function markAllRead(userId: string) {
  return db
    .update(notification)
    .set({ status: "read" })
    .where(
      and(eq(notification.userId, userId), eq(notification.status, "unread"))
    );
}

export function remove(userId: string, id: string) {
  return db
    .delete(notification)
    .where(and(eq(notification.userId, userId), eq(notification.id, id)))
    .returning({ id: notification.id });
}

export async function findPreferences(userId: string) {
  const [row] = await db
    .select()
    .from(notificationPreference)
    .where(eq(notificationPreference.userId, userId))
    .limit(1);
  return row;
}

export async function upsertPreferences(
  userId: string,
  values: Omit<PreferenceRow, "userId" | "updatedAt">
) {
  const [row] = await db
    .insert(notificationPreference)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: notificationPreference.userId, set: values })
    .returning();
  return row;
}
