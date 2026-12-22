"use server";

import { rateLimitedAuthenticatedAction } from "~/server/actions/client";
import { getAuthHeaders } from "~/server/get-ip";

import { sessionIdSchema } from "../schemas";
import {
  listSessions,
  revokeOtherSessions,
  revokeSession,
} from "../server/session-service";

export const listSessionsAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "listSessionsAction" })
  .action(async ({ ctx }) =>
    listSessions(ctx.sessionId, await getAuthHeaders())
  );

export const revokeSessionAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "revokeSessionAction" })
  .inputSchema(sessionIdSchema)
  .action(async ({ parsedInput }) => {
    await revokeSession(parsedInput.sessionId, await getAuthHeaders());
  });

export const revokeOtherSessionsAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "revokeOtherSessionsAction" })
  .action(async () => {
    await revokeOtherSessions(await getAuthHeaders());
  });
