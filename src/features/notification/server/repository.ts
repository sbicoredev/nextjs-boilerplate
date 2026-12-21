import "server-only";

import { and, count, desc, eq } from "drizzle-orm";

import type { NotificationAction } from "~/domain/notification";
import { db } from "~/server/db/client";

import { notificationPreferences, notifications } from "./db-schema";

/**
 * Queries only. Every function takes the owning `userId` explicitly and puts
 * it in the WHERE clause, so a caller can never read or change another user's
 * rows by guessing an id.
 */

export type NotificationRow = typeof notifications.$inferSelect;
export type PreferenceRow = typeof notificationPreferences.$inferSelect;

export function listByUser(userId: string, limit: number) {
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function countUnread(userId: string) {
  const [row] = await db
    .select({ value: count() })
    .from(notifications)
    .where(
      and(eq(notifications.userId, userId), eq(notifications.status, "unread"))
    );
  return row?.value ?? 0;
}

export function insert(
  userId: string,
  input: { title: string; body: string; actions?: NotificationAction[] }
) {
  return db
    .insert(notifications)
    .values({ userId, ...input })
    .returning();
}

export function markRead(userId: string, id: string) {
  return db
    .update(notifications)
    .set({ status: "read" })
    .where(and(eq(notifications.userId, userId), eq(notifications.id, id)))
    .returning({ id: notifications.id });
}

export function markAllRead(userId: string) {
  return db
    .update(notifications)
    .set({ status: "read" })
    .where(
      and(eq(notifications.userId, userId), eq(notifications.status, "unread"))
    );
}

export function remove(userId: string, id: string) {
  return db
    .delete(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.id, id)))
    .returning({ id: notifications.id });
}

export async function findPreferences(userId: string) {
  const [row] = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId))
    .limit(1);
  return row;
}

export async function upsertPreferences(
  userId: string,
  values: Omit<PreferenceRow, "userId" | "updatedAt">
) {
  const [row] = await db
    .insert(notificationPreferences)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: notificationPreferences.userId, set: values })
    .returning();
  return row;
}
