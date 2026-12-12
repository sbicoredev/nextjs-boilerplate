# Authentication

Authentication is handled by [better-auth](https://www.better-auth.com),
configured in `src/server/auth/better-auth.ts`. The app uses email and password
with one-time-passcode (OTP) email verification, optional Google and GitHub
OAuth, and database-backed sessions.

## Building blocks

| Piece                | File                                              | Role                                                       |
| -------------------- | ------------------------------------------------- | ---------------------------------------------------------- |
| Server instance      | `src/server/auth/better-auth.ts`                  | The `auth` object: plugins, session policy, rate limit, hooks |
| Browser client       | `src/server/auth/auth-client.ts`                  | `authClient` with the `emailOTP` and `admin` client plugins |
| Session helper       | `src/server/auth/get-current-session.ts`          | `getCurrentSession()`, cached per request with React `cache` |
| Guards               | `src/server/auth/guards.ts`                       | `requireUser()`, `requireAdmin()` for pages                |
| Auth service         | `src/features/auth/server/auth-service.ts`        | Thin wrappers over `auth.api.*` used by actions            |
| Auth actions         | `src/features/auth/actions/auth-action.ts`        | Server actions behind the auth forms                       |
| Configuration        | `src/configs/auth-config.ts`                      | Which sign-in methods and OAuth providers are enabled      |
| Route handler        | `src/app/api/auth/[...all]/route.ts`              | Exposes better-auth's HTTP API under `/api/auth/*`         |

The database adapter is Drizzle (`provider: "pg"`, singular table names). The
auth tables live in `src/features/auth/server/db-schema.ts`; see
[Database schema](../reference/database-schema.md).

## Configuration summary

| Setting                          | Value                                                              |
| -------------------------------- | ------------------------------------------------------------------ |
| Email and password               | enabled (`authConfig.email.enabled`)                               |
| Sign-up                          | open (`authConfig.enableSignUp = true`)                            |
| Email verification               | required before sign-in                                            |
| Session lifetime                 | 7 days, refreshed at most once a day                               |
| Fresh session window             | better-auth default: 1 day                                         |
| Secure cookies                   | on when `NODE_ENV=production`                                      |
| OTP storage                      | encrypted                                                          |
| OTP lifetime / attempts          | `AUTH_OTP_EXPIRES` (300 s) / `AUTH_OTP_ALLOWED_ATTEMPT` (3)        |
| Revoke sessions on password reset| yes                                                                |
| Account deletion                 | enabled                                                            |
| Trusted origins                  | `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL`                        |

To close sign-up, set `enableSignUp` to `false` in `src/configs/auth-config.ts`.
It is wired to better-auth's `disableSignUp`.

## Flows

All forms call server actions on the strict `authRoutesActionClient` (see
[Server actions](server-actions.md)). Sensitive state between steps travels in
short-lived, httpOnly cookies rather than URLs.

### Sign-up and email verification

1. `/signup` submits `signUpWithPasswordAction`. better-auth creates the user
   (unverified) and, because `sendVerificationOnSignUp` is on, emails a code.
2. The action stores the address in the `sign-up-email` cookie (httpOnly,
   `SameSite=Lax`, 24 hours, `Secure` in production) and redirects to
   `/verify-email`.
3. `/verify-email` reads that cookie on the server. With no cookie it redirects
   back to `/signup`. The form submits `verifyEmailOtpAction`.
4. After verification the user signs in at `/signin`. The cookie is cleared by
   `signInWithPasswordAction` rather than by the verify step, because changing a
   cookie in a server action re-renders the page and would erase the
   "verified" success state.

A new account also gets a welcome notification through a better-auth
`databaseHooks.user.create.after` hook. A failure there is reported but never
blocks sign-up.

### Sign-in

`signInWithPasswordAction` calls `auth.api.signInEmail`. The redirect target
comes from the `callback-url` query parameter (set by the proxy when it bounces
an anonymous visitor from `/dashboard/...`) and is passed through
`getSafeRedirectPath`, so only same-origin paths are honoured. The default
target is `/`. "Remember me" is part of the sign-in schema.

### Password reset

1. `/forgot-password` submits `requestPasswordResetOtpAction`, which sends an OTP
   of type `forget-password` and sets the `email-otp` cookie.
2. `/reset-password` collects the code and a new password and submits
   `resetPasswordAction` (`auth.api.resetPasswordEmailOTP`).
3. All other sessions of that user are revoked (`revokeSessionsOnPasswordReset`).

### Email change (settings)

Three codes protect the change so a stolen session alone cannot re-point an
account:

1. `sendCurrentEmailCodeAction` sends a code to the **current** address. The
   address comes from the session, not from input.
2. `requestEmailChangeAction` takes the new address plus the current-address
   code, then sends a code to the **new** address.
3. `changeEmailAction` takes the new-address code and completes the change.

### Password change, sessions and account deletion

- `changePasswordAction` revokes the user's other sessions.
- `revokeSessionAction` and `revokeOtherSessionsAction` power the device list in
  Settings, Security.
- `deleteAccountAction` requires the password, or for OAuth-only accounts a
  session younger than the fresh-session window.

### Sign-out

The `useSignOut` hook calls `authClient.signOut()`, then navigates and refreshes
the router.

### OAuth (Google, GitHub)

A provider is active when both its client id and secret are set. A lone half
fails at boot. The sign-in and sign-up pages read the configured providers on
the server and render one button each. Clicking calls
`authClient.signIn.social`. Register
`${BETTER_AUTH_URL}/api/auth/callback/<provider>` with the provider. Details:
[OAuth providers](../guides/oauth-providers.md).

## OTP email types

`sendVerificationOTP` in `better-auth.ts` maps the OTP type to the email copy:

| Type                 | Used for                                  | Subject                              |
| -------------------- | ----------------------------------------- | ------------------------------------ |
| `email-verification` | sign-up verification, step 1 of email change | Verify your email                 |
| `forget-password`    | password reset                            | Reset your password                  |
| `sign-in`            | OTP sign-in (supported by the plugin)     | Your sign-in code                    |
| `change-email`       | confirming the new address                | Confirm your new email address       |

The subject is suffixed with the app name. Emails render the
`verify-otp-email` template; see [Email](../guides/email.md). OTP sign-up
through the plugin is disabled (`disableSignUp: true`), so an OTP can never
create an account by itself.

## Password rules

Defined once in `src/shared/lib/validators/common.ts` and used by every form and
action: 8 to 30 characters, at least one uppercase letter and one number.
Passwords are hashed by better-auth (scrypt).

## Client-side session access

`(dashboard)` layouts verify the session on the server and expose it through
`AuthContext` (`useAuth()`). Public pages do not read cookies on the server, so
components such as the site header call `authClient.useSession()` in the
browser. This keeps public pages statically renderable. See
[Frontend](frontend.md#layout-tree-and-rendering-strategy).

## Extending

- **Add a plugin** (passkeys, two-factor, organizations): add it to `plugins` in
  `better-auth.ts` and the matching client plugin in `auth-client.ts`, then
  regenerate the schema with the better-auth CLI and add a Drizzle migration. See
  [Database and migrations](../guides/database-and-migrations.md).
- **Add an OAuth provider**: extend `authConfig` and `OAUTH_PROVIDERS`
  (`src/shared/constants/auth.ts`), add the env vars to `src/shared/env/server.ts`
  and a button definition in `social-sign-in.tsx`.
- **Change a redirect**: edit `AUTH_REDIRECT_PATHS` and `AUTH_ROUTES` in
  `src/shared/constants/auth.ts`. The sitemap and proxy read from the same
  constants.
