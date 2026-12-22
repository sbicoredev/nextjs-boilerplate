import "server-only";

import { ActionError } from "~/server/actions/action-error";
import { auth } from "~/server/auth/better-auth";

import type { DeviceSession } from "../types";

/**
 * better-auth identifies sessions by their token, which must never reach the
 * browser. The client works with session ids; the token stays in this file.
 */
export async function listSessions(
  currentSessionId: string,
  headers: Headers
): Promise<DeviceSession[]> {
  const sessions = await auth.api.listSessions({ headers });
  return sessions.map((session) => ({
    id: session.id,
    userAgent: session.userAgent ?? null,
    ipAddress: session.ipAddress ?? null,
    createdAt: session.createdAt.toISOString(),
    isCurrent: session.id === currentSessionId,
  }));
}

export async function revokeSession(sessionId: string, headers: Headers) {
  // `listSessions` only returns the caller's own sessions, so an id belonging
  // to someone else is simply not found.
  const sessions = await auth.api.listSessions({ headers });
  const target = sessions.find((session) => session.id === sessionId);
  if (!target) {
    throw new ActionError("Session not found.");
  }
  await auth.api.revokeSession({ headers, body: { token: target.token } });
}

export async function revokeOtherSessions(headers: Headers) {
  await auth.api.revokeOtherSessions({ headers });
}
