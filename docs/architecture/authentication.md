# Authentication

[better-auth](https://www.better-auth.com) handles authentication, and it's
configured in `src/server/auth/better-auth.ts`. Users sign in with an email and
password and verify their address with a one-time passcode (OTP) sent by email.
Google and GitHub OAuth are optional, and sessions are stored in the database.

## Building blocks

| Piece           | File                                       | Role                                                          |
| --------------- | ------------------------------------------ | ------------------------------------------------------------- |
| Server instance | `src/server/auth/better-auth.ts`           | The `auth` object: plugins, session policy, rate limit, hooks |
| Browser client  | `src/server/auth/auth-client.ts`           | `authClient` with the `emailOTP` and `admin` client plugins   |
| Session helper  | `src/server/auth/get-current-session.ts`   | `getCurrentSession()`, cached per request with React `cache`  |
| Guards          | `src/server/auth/guards.ts`                | `requireUser()` and `requireAdmin()` for pages                |
| Auth service    | `src/features/auth/server/auth-service.ts` | Thin wrappers over `auth.api.*` that the actions use          |
| Auth actions    | `src/features/auth/actions/auth-action.ts` | Server actions behind the auth forms                          |
| Configuration   | `src/configs/auth-config.ts`               | Which sign-in methods and OAuth providers are enabled         |
| Route handler   | `src/app/api/auth/[...all]/route.ts`       | Exposes better-auth's HTTP API under `/api/auth/*`            |

The database adapter is Drizzle (`provider: "pg"`). The auth tables are in
`src/features/auth/server/db-schema.ts`. See the
[database schema](../reference/database-schema.md).

## Configuration summary

| Setting                           | Value                                                       |
| --------------------------------- | ----------------------------------------------------------- |
| Email and password                | enabled (`authConfig.email.enabled`)                        |
| Sign-up                           | open (`authConfig.enableSignUp = true`)                     |
| Email verification                | required before sign-in                                     |
| Session lifetime                  | 7 days, refreshed at most once a day                        |
| Fresh session window              | better-auth default: 1 day                                  |
| Secure cookies                    | on when `NODE_ENV=production`                               |
| OTP storage                       | encrypted                                                   |
| OTP lifetime / attempts           | `AUTH_OTP_EXPIRES` (300 s) / `AUTH_OTP_ALLOWED_ATTEMPT` (3) |
| Revoke sessions on password reset | yes                                                         |
| Account deletion                  | enabled                                                     |
| Trusted origins                   | `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL`                 |

To close sign-up, set `enableSignUp` to `false` in `src/configs/auth-config.ts`.
It's wired to better-auth's `disableSignUp`.

## Flows

Every form calls a server action on the strict `authRoutesActionClient` (see
[Server actions](server-actions.md)). The state that has to survive between
steps travels in short-lived, httpOnly cookies, not in URLs.

### Sign-up and email verification

```mermaid
sequenceDiagram
    actor U as User
    participant S as /signup
    participant A as signUpWithPasswordAction
    participant BA as better-auth
    participant V as /verify-email
    U->>S: name, email, password
    S->>A: submit
    A->>BA: create the user (unverified)
    BA-->>U: email with a one-time code
    A-->>U: set sign-up-email cookie, redirect
    U->>V: open the page
    V->>V: read the cookie on the server
    U->>V: enter the code
    V->>BA: verifyEmailOtpAction
    BA-->>V: email verified
    Note over U,V: The user then signs in at /signin,<br/>which also clears the cookie
```

1. `/signup` submits `signUpWithPasswordAction`. better-auth creates the user
   (unverified) and, since `sendVerificationOnSignUp` is on, emails a code.
2. The action saves the address in the `sign-up-email` cookie (httpOnly,
   `SameSite=Lax`, 24 hours, `Secure` in production) and redirects to
   `/verify-email`.
3. `/verify-email` reads that cookie on the server. If it's missing, the page
   redirects back to `/signup`. The form submits `verifyEmailOtpAction`.
4. After verification, the user signs in at `/signin`. It's
   `signInWithPasswordAction` that clears the cookie, not the verify step.
   Changing a cookie inside a server action re-renders the page, and that would
   wipe out the "verified" success message.

A new account also gets a welcome notification, through a better-auth
`databaseHooks.user.create.after` hook. If that fails, the error is reported
and sign-up carries on.

### Sign-in

`signInWithPasswordAction` calls `auth.api.signInEmail`. The redirect target
comes from the `callback-url` query parameter. The proxy sets it when it sends an
anonymous visitor away from `/dashboard/...`. The value goes through
`getSafeRedirectPath`, so only same-origin paths are accepted. The default
target is `/`. "Remember me" is part of the sign-in schema.

### Password reset

1. `/forgot-password` submits `requestPasswordResetOtpAction`, which sends an OTP
   of type `forget-password` and sets the `email-otp` cookie.
2. `/reset-password` collects the code and a new password and submits
   `resetPasswordAction` (`auth.api.resetPasswordEmailOTP`).
3. All other sessions of that user are revoked (`revokeSessionsOnPasswordReset`).

### Email change (settings)

Changing the email takes three codes, so a stolen session alone can't point an
account at a different address:

1. `sendCurrentEmailCodeAction` sends a code to the **current** address. The
   address comes from the session, not from input.
2. `requestEmailChangeAction` takes the new address and the code from the
   current address, then sends a code to the **new** address.
3. `changeEmailAction` takes the code from the new address and finishes the
   change.

### Password change, sessions and account deletion

- `changePasswordAction` revokes the user's other sessions.
- `revokeSessionAction` and `revokeOtherSessionsAction` power the device list in
  Settings, Security.
- `deleteAccountAction` asks for the password. For accounts that only use OAuth,
  it asks for a session newer than the fresh-session window instead.

### Sign-out

The `useSignOut` hook calls `authClient.signOut()`, then navigates and refreshes
the router.

### OAuth (Google, GitHub)

A provider is active when both its client id and secret are set. If only one of
the two is set, the app won't boot. The sign-in and sign-up pages read the
configured providers on the server and render one button for each. Clicking a
button calls `authClient.signIn.social`. You have to register
`${BETTER_AUTH_URL}/api/auth/callback/<provider>` with the provider. More in
[OAuth providers](../guides/oauth-providers.md).

## OTP email types

`sendVerificationOTP` in `better-auth.ts` maps each OTP type to its email copy:

| Type                 | Used for                                     | Subject                        |
| -------------------- | -------------------------------------------- | ------------------------------ |
| `email-verification` | sign-up verification, step 1 of email change | Verify your email              |
| `forget-password`    | password reset                               | Reset your password            |
| `sign-in`            | OTP sign-in (supported by the plugin)        | Your sign-in code              |
| `change-email`       | confirming the new address                   | Confirm your new email address |

The app name is added to the end of each subject. The emails use the
`verify-otp-email` template, covered in [Email](../guides/email.md). The plugin's
OTP sign-up is turned off (`disableSignUp: true`), so a code can never create an
account by itself.

## Password rules

The rules are defined once, in `src/shared/lib/validators/common.ts`, and every
form and action uses them: 8 to 30 characters, with at least one uppercase letter
and one number. better-auth hashes passwords with scrypt.

## Client-side session access

The `(dashboard)` layouts check the session on the server and pass it down
through `AuthContext` (`useAuth()`). Public pages don't read cookies on the
server, so components like the site header call `authClient.useSession()` in the
browser. That keeps public pages statically renderable. See
[Frontend](frontend.md#layout-tree-and-rendering-strategy).

## Extending

- **Add a plugin** (passkeys, two-factor, organizations): add it to `plugins` in
  `better-auth.ts` and the matching client plugin in `auth-client.ts`. Then
  regenerate the schema with the better-auth CLI and add a Drizzle migration.
  See [Database and migrations](../guides/database-and-migrations.md).
- **Add an OAuth provider**: extend `authConfig` and `OAUTH_PROVIDERS`
  (`src/shared/constants/auth.ts`), add the env vars to
  `src/shared/env/server.ts`, and add a button definition in
  `social-sign-in.tsx`.
- **Change a redirect**: edit `AUTH_REDIRECT_PATHS` and `AUTH_ROUTES` in
  `src/shared/constants/auth.ts`. The sitemap and the proxy read the same
  constants.
