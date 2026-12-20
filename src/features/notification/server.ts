// Server-only public API of the notification feature. Import server code from
// "~/features/notification/server", never from its internal files, and never
// import this from a Client Component (the modules below are `server-only`).
export {
  createNotification,
  getNotificationSummary,
  getPreferences,
} from "./server/notification-service";
export { sendWelcomeNotification } from "./server/welcome";
