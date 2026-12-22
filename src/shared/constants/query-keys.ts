/** TanStack Query keys shared across a feature, so none of them hard-codes a string. */
export const QUERY_KEYS = {
  /** The user's active sessions (devices). */
  sessions: ["sessions"],
  /** Notification summary. */
  notifications: ["notifications"],
} as const;
