// Client-safe exports only. Server code imports from
// "~/features/notification/server" so it never ends up in a client bundle
// through this barrel.

export { NotificationSettings } from "./components/notification-settings";
export { NotificationTrigger } from "./components/notification-trigger";
export { Notifications } from "./components/notifications";
