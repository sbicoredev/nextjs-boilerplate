/** A signed-in device as the sessions screen sees it. No session token. */
export type DeviceSession = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  isCurrent: boolean;
};
