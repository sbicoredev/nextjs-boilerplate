/** Limits that more than one place has to agree on. */

// next.config.ts `serverActions.bodySizeLimit` must stay above this.
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_MAX_MB = AVATAR_MAX_BYTES / (1024 * 1024);

export const NAME_LENGTH = { min: 2, max: 30 } as const;
/** Stricter minimum applied only when creating an account. */
export const SIGNUP_NAME_MIN = 3;

/** Rules for CHOOSING a password. Signing in accepts anything up to the input cap. */
export const PASSWORD_LENGTH = { min: 8, max: 64 } as const;
/** Cap for password fields that only check an existing password. */
export const PASSWORD_INPUT_MAX = 128;

/** Digits in the one-time codes sent by email. */
export const OTP_LENGTH = 6;
