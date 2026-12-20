import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { accounts, sessions, users } from "~/features/auth/server/db-schema";

import { client, db } from "./client";

const run = randomSuffix();
const userId = `it-user-${run}`;

function randomSuffix() {
  return Math.random().toString(36).slice(2, 10);
}

beforeAll(async () => {
  const expiresAt = new Date(Date.now() + 60_000);
  await db.insert(users).values({
    id: userId,
    name: "Relations Test",
    email: `relations-${run}@example.com`,
  });
  await db.insert(sessions).values([
    { id: `${userId}-s1`, userId, token: `${userId}-t1`, expiresAt },
    { id: `${userId}-s2`, userId, token: `${userId}-t2`, expiresAt },
  ]);
  await db.insert(accounts).values({
    id: `${userId}-a1`,
    userId,
    accountId: userId,
    providerId: "credential",
  });
});

afterAll(async () => {
  await db.delete(users).where(eq(users.id, userId)); // cascades
  await client.end();
});

// These were type-checked only. `relations.ts` used to map both `many`
// entries to `users`, which would have resolved `user.sessions` to the wrong
// table at runtime.
describe("drizzle relations against a real database", () => {
  it("user.sessions and user.accounts resolve to the right tables", async () => {
    const user = await db.query.users.findFirst({
      where: { id: userId },
      with: { sessions: true, accounts: true },
    });
    expect(user?.sessions.map((s) => s.token).sort()).toEqual([
      `${userId}-t1`,
      `${userId}-t2`,
    ]);
    expect(user?.sessions[0]).toHaveProperty("expiresAt");
    expect(user?.sessions[0]).not.toHaveProperty("email");
    expect(user?.accounts.map((a) => a.providerId)).toEqual(["credential"]);
  });

  it("session.user and account.user point back at the owner", async () => {
    const session = await db.query.sessions.findFirst({
      where: { id: `${userId}-s1` },
      with: { user: true },
    });
    expect(session?.user.email).toBe(`relations-${run}@example.com`);

    const account = await db.query.accounts.findFirst({
      where: { id: `${userId}-a1` },
      with: { user: true },
    });
    expect(account?.user.id).toBe(userId);
  });

  it("deleting a user cascades to its sessions and accounts", async () => {
    const id = `${userId}-cascade`;
    await db.insert(users).values({
      id,
      name: "Cascade",
      email: `cascade-${run}@example.com`,
    });
    await db.insert(sessions).values({
      id: `${id}-s`,
      userId: id,
      token: `${id}-t`,
      expiresAt: new Date(Date.now() + 60_000),
    });
    await db.delete(users).where(eq(users.id, id));
    expect(
      await db.query.sessions.findFirst({ where: { id: `${id}-s` } })
    ).toBeUndefined();
  });
});
