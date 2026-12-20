import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/** Default for CLIENT_IP_HEADER; exported for code that runs at module load. */
export const DEFAULT_CLIENT_IP_HEADER = "x-forwarded-for";

export const serverEnv = createEnv({
  server: {
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    // db
    DB_URL: z.url(),
    // auth
    BETTER_AUTH_URL: z.url(),
    BETTER_AUTH_SECRET: z
      .string()
      .min(
        32,
        "BETTER_AUTH_SECRET must be at least 32 characters (openssl rand -base64 32)"
      ),
    AUTH_OTP_EXPIRES: z.coerce.number().default(300),
    AUTH_OTP_ALLOWED_ATTEMPT: z.coerce.number().default(3),
    // email
    SMTP_SERVER_HOST: z.string(),
    SMTP_SERVER_PORT: z.coerce.number(),
    SMTP_SERVER_USERNAME: z.string(),
    SMTP_SERVER_PASSWORD: z.string(),
    /**
     * How to secure the SMTP connection:
     *  - "implicit": TLS from the first byte (SMTPS, port 465)
     *  - "starttls": plain connect, then a REQUIRED upgrade (port 587)
     *  - "none": no TLS — local dev catchers like Mailpit only
     *  - "auto" (default): implicit on port 465, STARTTLS in production,
     *    none otherwise
     */
    SMTP_SERVER_TLS: z
      .enum(["auto", "implicit", "starttls", "none"])
      .default("auto"),
    EMAIL_FROM: z.string(),
    /**
     * Defaults to ON in production and OFF elsewhere, so a forgotten variable
     * can't silently disable rate limiting in a real deployment.
     */
    RATE_LIMIT_ENABLED: z
      .enum(["true", "false"])
      .optional()
      .transform((v) =>
        v === undefined ? process.env.NODE_ENV === "production" : v === "true"
      ),
    /**
     * Header carrying the real client IP. It MUST be one your reverse proxy
     * sets/overwrites (e.g. cf-connecting-ip, x-real-ip); a header a client
     * can send freely lets anyone dodge rate limits. Default: x-forwarded-for.
     */
    CLIENT_IP_HEADER: z.string().min(1).default(DEFAULT_CLIENT_IP_HEADER),
    /**
     * Number of trusted reverse proxies that append to x-forwarded-for. The
     * client IP is taken that many entries from the RIGHT, since anything to
     * the left may have been supplied by the client.
     */
    TRUSTED_PROXY_HOPS: z.coerce.number().int().min(1).default(1),
    /**
     * Comma separated proxy IPs/CIDRs handed to better-auth as
     * `advanced.ipAddress.trustedProxies` (see its rate-limit docs).
     */
    TRUSTED_PROXIES: z
      .string()
      .optional()
      .transform((v) =>
        v
          ?.split(",")
          .map((entry) => entry.trim())
          .filter(Boolean)
      ),
    /**
     * General limit, applied per client IP by proxy.ts to every page request
     * (and by public Server Actions). Generous on purpose: one page view can
     * be several requests, so this only stops scraping and floods.
     */
    RATE_LIMIT_TTL: z.coerce.number().default(60),
    RATE_LIMIT_MAX: z.coerce.number().default(120),
    /**
     * Strict limit for credential-style endpoints (sign-in, sign-up, OTP
     * requests, /api/auth/*), per client IP.
     */
    AUTH_RATE_LIMIT_TTL: z.coerce.number().default(60),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().default(10),
    /**
     * Limit for authenticated Server Actions, per user AND per action, so a
     * background poll (notifications) can't starve a form submit.
     */
    USER_RATE_LIMIT_TTL: z.coerce.number().default(60),
    USER_RATE_LIMIT_MAX: z.coerce.number().default(60),
    UPSTASH_REDIS_REST_URL: z.url().optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
    // oauth (all optional). A provider is switched on automatically when
    // BOTH its id and secret are set — see src/configs/auth-config.ts. The
    // redirect URI to register with the provider is
    // `${BETTER_AUTH_URL}/api/auth/callback/<provider>`.
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    GITHUB_CLIENT_ID: z.string().optional(),
    GITHUB_CLIENT_SECRET: z.string().optional(),
  },
  // If you're using Next.js < 13.4.4, you'll need to specify the runtimeEnv manually
  // runtimeEnv: {
  //   DATABASE_URL: process.env.DATABASE_URL,
  //   OPEN_AI_API_KEY: process.env.OPEN_AI_API_KEY,
  // },
  // For Next.js >= 13.4.4, you can just reference process.env:
  experimental__runtimeEnv: process.env,
  /**
   * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially
   * useful for Docker builds.
   */
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  /**
   * Makes it so that empty strings are treated as undefined. `SOME_VAR: z.string()` and
   * `SOME_VAR=''` will throw an error.
   */
  emptyStringAsUndefined: true,
});

// Cross-field checks t3-env's per-field schema can't express: fail at boot
// (like everything else in this file) rather than at the first rate-limited
// request, when the upstash credentials are missing.
if (
  !process.env.SKIP_ENV_VALIDATION &&
  serverEnv.RATE_LIMIT_ENABLED &&
  !(serverEnv.UPSTASH_REDIS_REST_URL && serverEnv.UPSTASH_REDIS_REST_TOKEN)
) {
  throw new Error(
    "Rate limiting is enabled (RATE_LIMIT_ENABLED=true, the default in production) but UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are not set."
  );
}

// An OAuth provider needs both halves of its credentials; a lone id or secret
// is always a copy/paste mistake, so fail at boot instead of at first sign-in.
for (const [name, id, secret] of [
  ["GOOGLE", serverEnv.GOOGLE_CLIENT_ID, serverEnv.GOOGLE_CLIENT_SECRET],
  ["GITHUB", serverEnv.GITHUB_CLIENT_ID, serverEnv.GITHUB_CLIENT_SECRET],
] as const) {
  if (!process.env.SKIP_ENV_VALIDATION && Boolean(id) !== Boolean(secret)) {
    throw new Error(
      `${name}_CLIENT_ID and ${name}_CLIENT_SECRET must be set together.`
    );
  }
}
