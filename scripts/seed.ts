/**
 * Seeds a single admin account (admin@example.com by default).
 *
 * Password: `SEED_ADMIN_PASSWORD` if set, otherwise a random one that is
 * printed once at the end. There is deliberately no well-known default, so a
 * seeded database never contains a guessable admin login. Override the email
 * with `SEED_ADMIN_EMAIL`.
 *
 * Requires the dev server to be running (`pnpm dev`), because it signs up
 * through better-auth's real HTTP endpoint rather than calling
 * `auth.api.signUpEmail()` in-process — better-auth's `nextCookies()`
 * plugin needs a real Next.js request context (`next/headers`) to set the
 * session cookie, which a standalone script doesn't have. Hitting the
 * actual endpoint is also just a more faithful test that sign-up works at
 * all, which running this script tends to double as.
 *
 * After sign-up, this script connects to Postgres directly to mark the
 * account as email-verified and grant the `admin` role — both steps a
 * normal user goes through UI/OTP flows for, which doesn't make sense to
 * automate for a one-off seed.
 *
 * Usage: pnpm dev            (in one terminal)
 *        pnpm db:seed        (in another)
 */
import { randomBytes } from "node:crypto";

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

const APP_URL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
const PASSWORD_FROM_ENV = Boolean(process.env.SEED_ADMIN_PASSWORD);
// Random fallback: 18 url-safe chars + a guaranteed uppercase letter and digit,
// so it satisfies the app's password policy.
const ADMIN_PASSWORD =
  process.env.SEED_ADMIN_PASSWORD ??
  `${randomBytes(13).toString("base64url")}A1`;
let createdAdmin = true;
const ADMIN_NAME = "Admin";

async function main() {
  // Imported after `config()` so these modules see the loaded env vars.
  const { db } = await import("../src/server/db/client");
  const { users } = await import("../src/features/auth/server/db-schema");
  const { notifications } = await import(
    "../src/features/notification/server/db-schema"
  );

  console.log(`Seeding admin account at ${APP_URL} ...`);

  const response = await fetch(`${APP_URL}/api/auth/sign-up/email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: APP_URL,
    },
    body: JSON.stringify({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      name: ADMIN_NAME,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    if (body.includes("already exists") || response.status === 422) {
      console.log(
        `${ADMIN_EMAIL} already exists — skipping sign-up, just verifying role/verification.`
      );
      createdAdmin = false;
    } else {
      throw new Error(
        `Sign-up failed (${response.status}): ${body}\n\n` +
          "Is the dev server running? This script needs `pnpm dev` in another terminal."
      );
    }
  }

  const [updated] = await db
    .update(users)
    .set({ emailVerified: true, role: "admin" })
    .where(eq(users.email, ADMIN_EMAIL))
    .returning();

  if (!updated) {
    throw new Error(
      `Could not find ${ADMIN_EMAIL} after sign-up — check DB_URL points at the same database the dev server is using.`
    );
  }

  // The welcome notification is created by a better-auth hook on sign-up;
  // add a couple of extra ones so the notification UI has content to show.
  const existing = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(eq(notifications.userId, updated.id))
    .limit(2);
  if (existing.length < 2) {
    await db.insert(notifications).values([
      {
        userId: updated.id,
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
        userId: updated.id,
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
  }

  console.log("Done. You can sign in with:");
  console.log(`  email:    ${ADMIN_EMAIL}`);
  if (!createdAdmin) {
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
