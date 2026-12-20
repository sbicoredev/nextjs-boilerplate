import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { users } from "~/features/auth/server/db-schema";
import { client, db } from "~/server/db/client";

import {
  createNotification,
  deleteNotification,
  getNotificationSummary,
  getPreferences,
  markAllNotificationsRead,
  markNotificationRead,
  updatePreferences,
} from "./notification-service";

const run = Math.random().toString(36).slice(2, 10);
const userId = `it-notif-${run}`;
const otherUserId = `it-notif-other-${run}`;

beforeAll(async () => {
  await db.insert(users).values([
    { id: userId, name: "Notif", email: `notif-${run}@example.com` },
    { id: otherUserId, name: "Other", email: `notif-other-${run}@example.com` },
  ]);
});

afterAll(async () => {
  await db.delete(users).where(eq(users.id, userId));
  await db.delete(users).where(eq(users.id, otherUserId));
  await client.end();
});

describe("notifications (real Postgres)", () => {
  it("creates notifications that list newest-first with an unread count", async () => {
    const first = await createNotification(userId, {
      title: "First",
      body: "1",
    });
    await new Promise((resolve) => setTimeout(resolve, 15));
    const second = await createNotification(userId, {
      title: "Second",
      body: "2",
      actions: [
        { id: "go", label: "Go", href: "/dashboard", style: "primary" },
      ],
    });
    expect(first?.status).toBe("unread");

    const summary = await getNotificationSummary(userId);
    expect(summary.unreadCount).toBe(2);
    expect(summary.items.map((n) => n.title)).toEqual(["Second", "First"]);
    expect(summary.items[0]?.actions).toEqual([
      { id: "go", label: "Go", href: "/dashboard", style: "primary" },
    ]);
    expect(second?.id).toBeTruthy();
  });

  it("marks one as read, and refuses someone else's notification", async () => {
    const { items } = await getNotificationSummary(userId);
    const [target] = items;
    if (!target) {
      throw new Error("expected a notification");
    }
    // Another user can't touch it.
    await expect(markNotificationRead(otherUserId, target.id)).rejects.toThrow(
      "Notification not found."
    );
    await markNotificationRead(userId, target.id);
    expect((await getNotificationSummary(userId)).unreadCount).toBe(1);
  });

  it("marks everything read and keeps users isolated", async () => {
    await createNotification(otherUserId, { title: "Other's", body: "x" });
    await markAllNotificationsRead(userId);
    expect((await getNotificationSummary(userId)).unreadCount).toBe(0);
    // markAll for one user must not touch another user's rows.
    expect((await getNotificationSummary(otherUserId)).unreadCount).toBe(1);
  });

  it("deletes a notification, and errors on an unknown or foreign id", async () => {
    const created = await createNotification(userId, {
      title: "Temp",
      body: "t",
    });
    if (!created) {
      throw new Error("expected a notification");
    }
    await expect(deleteNotification(otherUserId, created.id)).rejects.toThrow(
      "Notification not found."
    );
    await deleteNotification(userId, created.id);
    await expect(deleteNotification(userId, created.id)).rejects.toThrow(
      "Notification not found."
    );
  });

  it("returns defaults until preferences are saved, then upserts", async () => {
    expect(await getPreferences(userId)).toMatchObject({
      type: "all",
      mobile: false,
      securityEmails: true,
    });

    const saved = await updatePreferences(userId, {
      type: "mentions",
      mobile: true,
      communicationEmails: true,
      socialEmails: false,
      marketingEmails: true,
    });
    expect(saved).toMatchObject({
      type: "mentions",
      mobile: true,
      marketingEmails: true,
    });
    expect(saved.securityEmails).toBe(true); // always on, never stored

    // Second save updates the same row (upsert), it doesn't add or fail.
    const again = await updatePreferences(userId, {
      type: "none",
      mobile: false,
      communicationEmails: false,
      socialEmails: false,
      marketingEmails: false,
    });
    expect(again).toMatchObject({ type: "none", mobile: false });
  });

  it("removes notifications when the user is deleted", async () => {
    const id = `${userId}-gone`;
    await db
      .insert(users)
      .values({ id, name: "Gone", email: `gone-${run}@example.com` });
    await createNotification(id, { title: "Bye", body: "b" });
    await db.delete(users).where(eq(users.id, id));
    expect((await getNotificationSummary(id)).items).toEqual([]);
  });
});
