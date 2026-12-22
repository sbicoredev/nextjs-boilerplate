// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  listSessions,
  revokeOtherSessions,
  revokeSession,
} from "./session-service";

const api = vi.hoisted(() => ({
  listSessions: vi.fn(),
  revokeSession: vi.fn(),
  revokeOtherSessions: vi.fn(),
}));

vi.mock("~/server/auth/better-auth", () => ({ auth: { api } }));

const headers = new Headers();
const row = (id: string) => ({
  id,
  token: `secret-${id}`,
  userAgent: null,
  ipAddress: undefined,
  createdAt: new Date("2026-01-02T03:04:05Z"),
});

beforeEach(() => {
  vi.resetAllMocks();
  api.listSessions.mockResolvedValue([row("mine"), row("other-device")]);
});

describe("session service", () => {
  it("lists sessions without their tokens and marks the current one", async () => {
    const sessions = await listSessions("mine", headers);
    expect(JSON.stringify(sessions)).not.toContain("secret");
    expect(sessions.map((s) => [s.id, s.isCurrent])).toEqual([
      ["mine", true],
      ["other-device", false],
    ]);
  });

  it("revokes one of the caller's sessions by id", async () => {
    await revokeSession("other-device", headers);
    expect(api.revokeSession).toHaveBeenCalledWith({
      headers,
      body: { token: "secret-other-device" },
    });
  });

  it("does not find an id that belongs to someone else", async () => {
    await expect(revokeSession("foreign", headers)).rejects.toThrow(
      "Session not found."
    );
    expect(api.revokeSession).not.toHaveBeenCalled();
  });

  it("revokes all other sessions", async () => {
    await revokeOtherSessions(headers);
    expect(api.revokeOtherSessions).toHaveBeenCalledWith({ headers });
  });
});
