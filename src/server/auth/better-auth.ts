import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, emailOTP } from "better-auth/plugins";
import { after } from "next/server";

import { authConfig } from "~/configs/auth-config";
import { siteConfig } from "~/configs/site-config";
import { clientEnv } from "~/env/client";
import { serverEnv } from "~/env/server";
import {
  accounts,
  sessions,
  users,
  verifications,
} from "~/features/auth/server/db-schema";
// better-auth.ts is the one place in server/ allowed to compose a feature in
// (biome.json override); everything else goes through the feature's public API.
import { sendWelcomeNotification } from "~/features/notification/server";
import { reportError } from "~/lib/error-reporter";
import { db } from "~/server/db/client";
import { sendEmail } from "~/server/email/send-email";
import VerifyOTPEmail from "~/server/email/templates/verify-otp-email";
import { CLIENT_IP_FOR_AUTH_HEADER } from "~/server/get-ip";
import { betterAuthRateLimitStorage } from "~/server/rate-limit/better-auth-storage";
import { deleteUserAvatars } from "~/server/storage/avatars";

const OTP_EMAIL_COPY = {
  "email-verification": {
    subject: "Verify your email",
    heading: "Verify your email",
  },
  "forget-password": {
    subject: "Reset your password",
    heading: "Reset your password",
  },
  "sign-in": { subject: "Your sign-in code", heading: "Your sign-in code" },
  "change-email": {
    subject: "Confirm your new email address",
    heading: "Confirm your new email address",
  },
} as const;

export const auth = betterAuth({
  appName: clientEnv.NEXT_PUBLIC_APP_NAME,
  baseURL: serverEnv.BETTER_AUTH_URL,
  secret: serverEnv.BETTER_AUTH_SECRET,
  // The browser client talks to NEXT_PUBLIC_APP_URL; trust it as well so a
  // differing public hostname (custom domain in front of the app) works.
  trustedOrigins: [
    ...new Set([serverEnv.BETTER_AUTH_URL, clientEnv.NEXT_PUBLIC_APP_URL]),
  ],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: users,
      session: sessions,
      account: accounts,
      verification: verifications,
    },
  }),
  advanced: {
    useSecureCookies: serverEnv.NODE_ENV === "production",
    // Set by withClientIp (server/get-ip.ts), which applies CLIENT_IP_HEADER
    // and TRUSTED_PROXY_HOPS. One resolver for the whole app.
    ipAddress: { ipAddressHeaders: [CLIENT_IP_FOR_AUTH_HEADER] },
    // Don't make the response wait for email: the delay would reveal whether an
    // address has an account.
    backgroundTasks: {
      handler: (task) => {
        try {
          after(task);
        } catch {
          // Outside a request (scripts, tests) the task is already running.
        }
      },
    },
  },
  // better-auth's built-in limiter covers the /api/auth/* endpoints that
  // http-surface.ts exposes (proxy.ts does not match /api). Enabled in every environment when RATE_LIMIT_ENABLED is true —
  // by default better-auth only enables it in production — and backed by the
  // shared Redis so limits hold across instances.
  rateLimit: {
    enabled: serverEnv.RATE_LIMIT_ENABLED,
    window: serverEnv.AUTH_RATE_LIMIT_TTL,
    max: serverEnv.AUTH_RATE_LIMIT_MAX,
    customStorage: betterAuthRateLimitStorage,
    customRules: {
      // Polled by the client on focus/navigation; limiting it only produces
      // false positives for legitimate users.
      "/get-session": false,
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh the expiry at most once a day
    // freshAge keeps its 1 day default: sensitive endpoints (delete account,
    // change email) require a session younger than that unless a password
    // is supplied.
  },
  databaseHooks: {
    user: {
      create: {
        after: async (created) => {
          await sendWelcomeNotification(created.id);
        },
      },
      delete: {
        after: async (deleted) => {
          // The account is already gone: report, don't fail the request.
          await deleteUserAvatars(deleted.id).catch((error) => {
            reportError(error, { scope: "avatar-cleanup" });
          });
        },
      },
    },
  },
  user: {
    deleteUser: {
      // Off by default in better-auth. With it on, POST /delete-user accepts
      // the account password (or a fresh session) — see
      // features/settings/server/profile-service.ts.
      enabled: true,
    },
  },
  emailAndPassword: {
    enabled: authConfig.email.enabled,
    // Wired to authConfig.enableSignUp, which was previously defined but unused.
    disableSignUp: !authConfig.enableSignUp,
    requireEmailVerification: authConfig.email.requiredVerification,
    revokeSessionsOnPasswordReset: true,
  },
  socialProviders: authConfig.socialProviders,
  plugins: [
    emailOTP({
      overrideDefaultEmailVerification: true,
      sendVerificationOnSignUp: true,
      disableSignUp: true,
      allowedAttempts: authConfig.email.otpAllowedAttempts,
      expiresIn: authConfig.email.otpExpiresIn,
      storeOTP: "encrypted",
      // OTP based email change: request-email-change sends a code to the NEW
      // address, change-email consumes it. Verifying the current address
      // first is on, so a hijacked session alone can't re-point the account.
      changeEmail: { enabled: true, verifyCurrentEmail: true },
      async sendVerificationOTP({ email, otp, type }) {
        const copy = OTP_EMAIL_COPY[type];
        await sendEmail({
          sendTo: email,
          subject: `${copy.subject} - ${siteConfig.name}`,
          react: VerifyOTPEmail({
            code: otp,
            heading: copy.heading,
            appUrl: siteConfig.url,
            appName: siteConfig.name,
            expiration: authConfig.email.otpExpiresIn,
          }),
        });
      },
    }),
    admin({ defaultRole: "user" }),
    nextCookies(),
  ],
});
