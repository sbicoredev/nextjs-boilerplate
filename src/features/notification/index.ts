// Client-safe exports only. Server code imports from
// "~/features/notification/server" so it never ends up in a client bundle
// through this barrel.

// Used by the settings feature's preferences form.
export { updatePreferencesAction } from "./actions/notification-action";
export { NotificationCard } from "./components/notification-card";
export { NotificationTrigger } from "./components/notification-trigger";
export { Notifications } from "./components/notifications";
export type { UpdatePreferencesInput } from "./schemas";
export { updatePreferencesSchema } from "./schemas";
export type {
  NotificationAction,
  NotificationItem,
  NotificationStatus,
  NotificationSummary,
} from "./types";
