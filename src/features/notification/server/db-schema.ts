import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import type {
  NotificationAction,
  NotificationChannel,
  NotificationStatus,
} from "~/domain/notification";
import { users } from "~/features/auth/server/db-schema";

export const notifications = pgTable(
  "notifications",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    status: text("status")
      .$type<NotificationStatus>()
      .default("unread")
      .notNull(),
    actions: jsonb("actions").$type<NotificationAction[]>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  // Every query is "this user's notifications, newest first".
  (table) => [
    index("notifications_user_id_created_at_idx").on(
      table.userId,
      table.createdAt
    ),
  ]
);

export const notificationPreferences = pgTable("notification_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type").$type<NotificationChannel>().default("all").notNull(),
  mobile: boolean("mobile").default(false).notNull(),
  communicationEmails: boolean("communication_emails").default(false).notNull(),
  socialEmails: boolean("social_emails").default(true).notNull(),
  marketingEmails: boolean("marketing_emails").default(false).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});
