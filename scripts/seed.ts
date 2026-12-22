/**
 * Seeds a single admin account (admin@example.com by default).
 *
 * Password: `SEED_ADMIN_PASSWORD` if set, otherwise a random one that is
 * printed once at the end. There is deliberately no well-known default, so a
 * seeded database never contains a guessable admin login. Override the email
 * with `SEED_ADMIN_EMAIL`.
 *
 * Writes straight to the database, so no dev server is needed. The password is
 * hashed with better-auth's own hasher and checked against the app's password
 * policy first. If the account already exists, only its role and verification
 * are updated.
 *
 * Usage: pnpm db:migrate && pnpm db:seed
 */
import { randomBytes, randomUUID } from "node:crypto";

import { hashPassword } from "better-auth/crypto";
import { config } from "dotenv";
import { eq } from "drizzle-orm";

config();

// This script creates an admin account. Running it against a production
// database is almost never what you want (and a leaked SEED_ADMIN_PASSWORD would
// be full admin access), so it refuses unless explicitly told otherwise.
if (
  process.env.NODE_ENV === "production" &&
  process.env.SEED_ALLOW_PRODUCTION !== "true"
) {
  console.error(
    "Refusing to seed an admin account with NODE_ENV=production. Set SEED_ALLOW_PRODUCTION=true if you really mean it (and change the password immediately)."
  );
  process.exit(1);
}

// better-auth stores and looks up email addresses in lower case.
const ADMIN_EMAIL = (
  process.env.SEED_ADMIN_EMAIL ?? "admin@example.com"
).toLowerCase();
const PASSWORD_FROM_ENV = Boolean(process.env.SEED_ADMIN_PASSWORD);
// Random fallback: 18 url-safe chars + a guaranteed lowercase letter, uppercase
// letter and digit, so it satisfies the app's password policy.
const ADMIN_PASSWORD =
  process.env.SEED_ADMIN_PASSWORD ??
  `${randomBytes(13).toString("base64url")}aA1`;

async function main() {
  // Imported after `config()` so these modules see the loaded env vars.
  const { db } = await import("../src/server/db/client");
  const { accounts, users } = await import(
    "../src/features/auth/server/db-schema"
  );
  const { notifications } = await import(
    "../src/features/notification/server/db-schema"
  );
  const { passwordValidator } = await import(
    "../src/shared/lib/validators/common"
  );

  const password = passwordValidator.safeParse(ADMIN_PASSWORD);
  if (!password.success) {
    throw new Error(
      `SEED_ADMIN_PASSWORD: ${password.error.issues[0]?.message}`
    );
  }

  const created = await db.transaction(async (tx) => {
    const [existing] = await tx
      .update(users)
      .set({ emailVerified: true, role: "admin" })
      .where(eq(users.email, ADMIN_EMAIL))
      .returning({ id: users.id });
    if (existing) {
      return false;
    }

    const userId = randomUUID();
    await tx.insert(users).values({
      id: userId,
      name: "Admin",
      email: ADMIN_EMAIL,
      emailVerified: true,
      role: "admin",
    });
    await tx.insert(accounts).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: await hashPassword(ADMIN_PASSWORD),
      updatedAt: new Date(),
    });
    // Sample content for the notification screens.
    await tx.insert(notifications).values([
      {
        userId,
        title: "Your seeded admin account",
        body: "You can manage roles and bans from the Users page.",
        actions: [
          {
            id: "users",
            label: "Open users",
            href: "/dashboard/users",
            style: "primary",
          },
        ],
      },
      {
        userId,
        title: "Notifications preferences",
        body: "Choose which emails you want to receive.",
        actions: [
          {
            id: "prefs",
            label: "Open settings",
            href: "/dashboard/settings/notifications",
          },
        ],
      },
    ]);
    return true;
  });

  console.log("Done. You can sign in with:");
  console.log(`  email:    ${ADMIN_EMAIL}`);
  if (!created) {
    console.log("  password: unchanged (the account already existed)");
  } else if (PASSWORD_FROM_ENV) {
    console.log("  password: the value of SEED_ADMIN_PASSWORD");
  } else {
    console.log(`  password: ${ADMIN_PASSWORD}   (shown once, not stored)`);
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
