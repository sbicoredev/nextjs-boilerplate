import "server-only";

import { serverEnv } from "~/env/server";

/**
 * Providers with credentials in the environment. A provider turns on by
 * setting BOTH its client id and secret (a lone half fails at boot, see
 * shared/env/server.ts) — there is no separate `enabled` flag to forget.
 *
 * Register `${BETTER_AUTH_URL}/api/auth/callback/<provider>` as the redirect
 * URI in the provider's console.
 */
const googleConfigured = Boolean(
  serverEnv.GOOGLE_CLIENT_ID && serverEnv.GOOGLE_CLIENT_SECRET
);
const githubConfigured = Boolean(
  serverEnv.GITHUB_CLIENT_ID && serverEnv.GITHUB_CLIENT_SECRET
);

export const authConfig = {
  enableSignUp: true,
  email: {
    enabled: true,
    requiredVerification: true,
    otpExpiresIn: serverEnv.AUTH_OTP_EXPIRES,
    otpAllowedAttempts: serverEnv.AUTH_OTP_ALLOWED_ATTEMPT,
  },
  socialProviders: {
    ...(googleConfigured && {
      google: {
        clientId: serverEnv.GOOGLE_CLIENT_ID as string,
        clientSecret: serverEnv.GOOGLE_CLIENT_SECRET as string,
        prompt: "select_account" as const,
      },
    }),
    ...(githubConfigured && {
      github: {
        clientId: serverEnv.GITHUB_CLIENT_ID as string,
        clientSecret: serverEnv.GITHUB_CLIENT_SECRET as string,
      },
    }),
  },
  /** Provider ids the sign-in UI should offer. */
  enabledOAuthProviders: [
    ...(googleConfigured ? (["google"] as const) : []),
    ...(githubConfigured ? (["github"] as const) : []),
  ],
};
