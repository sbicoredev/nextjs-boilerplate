# Server actions catalog

Every server action in the template, with the client it's built on and the Zod
schema that validates its input. To learn how the clients behave, read
[Server actions](../architecture/server-actions.md).

The clients are shortened like this: **auth-routes** is `authRoutesActionClient`
(an IP-based auth limit), **user** is `rateLimitedAuthenticatedAction` (session
plus a per-user limit), and **admin** is `adminAction` (session, per-user limit
and `role === "admin"`).

## Authentication (`src/features/auth/actions/auth-action.ts`)

| Action                          | Client      | Input schema                        | Behavior                                                                                  |
| ------------------------------- | ----------- | ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `signInWithPasswordAction`      | auth-routes | `signInSchema` + bound `redirectTo` | Signs in, clears the sign-up cookie, redirects to a safe target (default `/`)             |
| `signUpWithPasswordAction`      | auth-routes | `signUpSchema`                      | Creates the user, sets the `sign-up-email` cookie, redirects to `/verify-email`           |
| `verifyEmailOtpAction`          | auth-routes | `verifyEmailSchema`                 | Verifies the emailed code                                                                 |
| `sendVerificationOtpAction`     | auth-routes | `sendVerificationOtpSchema`         | Sends an OTP (`sign-in`, `email-verification` or `forget-password`). Used to resend codes |
| `requestPasswordResetOtpAction` | auth-routes | `forgotPasswordSchema`              | Sends a reset code, sets the `email-otp` cookie, redirects to `/reset-password`           |
| `resetPasswordAction`           | auth-routes | `resetPasswordSchema`               | Resets the password with the code, clears the cookie, redirects to `/signin`              |

## Settings (`src/features/settings/actions`)

| Action                       | Client | Input schema           | Behavior                                                                                |
| ---------------------------- | ------ | ---------------------- | --------------------------------------------------------------------------------------- |
| `updateProfileAction`        | user   | `updateProfileSchema`  | Changes the name (2 to 30 chars)                                                        |
| `uploadAvatarAction`         | user   | `avatarUploadSchema`   | Checks, re-encodes and stores a picture                                                 |
| `removeAvatarAction`         | user   | none                   | Removes the picture and its stored files                                                |
| `changePasswordAction`       | user   | `updatePasswordSchema` | Changes the password and revokes other sessions                                         |
| `deleteAccountAction`        | user   | `deleteAccountSchema`  | Deletes the account. Password optional for OAuth-only accounts (fresh session required) |
| `sendCurrentEmailCodeAction` | user   | none                   | Sends a code to the current address (taken from the session)                            |
| `requestEmailChangeAction`   | user   | `emailChangeSchema`    | Verifies the current-address code, sends a code to the new address                      |
| `changeEmailAction`          | user   | `emailChangeSchema`    | Completes the change with the new-address code                                          |
| `listSessionsAction`         | user   | none                   | The caller's sessions, without tokens                                                   |
| `revokeSessionAction`        | user   | `sessionIdSchema`      | Revokes one of the caller's sessions by id                                              |
| `revokeOtherSessionsAction`  | user   | none                   | Revokes every session except the current one                                            |

## Notifications (`src/features/notification/actions/notification-action.ts`)

| Action                           | Client | Input schema              | Behavior                                            |
| -------------------------------- | ------ | ------------------------- | --------------------------------------------------- |
| `listNotificationsAction`        | user   | none                      | Latest 50 notifications and the total unread count  |
| `markNotificationReadAction`     | user   | `notificationIdSchema`    | Marks one read; "Notification not found." otherwise |
| `markAllNotificationsReadAction` | user   | none                      | Marks all unread as read                            |
| `deleteNotificationAction`       | user   | `notificationIdSchema`    | Deletes one                                         |
| `updatePreferencesAction`        | user   | `updatePreferencesSchema` | Upserts preferences, revalidates the settings page  |

There's **no** client-facing action to create a notification, on purpose. Create
them from server code with `createNotification(userId, { title, body, actions })`
(`server/notification-service.ts`). To call it from outside the feature, export it
from `features/notification/server.ts` first.

## Admin (`src/features/admin/actions/admin-action.ts`)

| Action                     | Client | Input schema    | Behavior                                                |
| -------------------------- | ------ | --------------- | ------------------------------------------------------- |
| `setUserRoleAction`        | admin  | `setRoleSchema` | Sets `admin` or `user`. Not on yourself                 |
| `banUserAction`            | admin  | `banUserSchema` | Bans with optional reason and duration. Not on yourself |
| `unbanUserAction`          | admin  | `userIdSchema`  | Lifts a ban                                             |
| `removeUserAction`         | admin  | `userIdSchema`  | Deletes a user. Not on yourself                         |
| `revokeUserSessionsAction` | admin  | `userIdSchema`  | Revokes all of a user's sessions                        |

## Schemas

| Schema                      | Fields                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------ |
| `signInSchema`              | `email`, `password`, `rememberMe?`                                                                     |
| `signUpSchema`              | `name` (min 3), `email`, `password`, `confirmPassword`                                                 |
| `verifyEmailSchema`         | `email`, `otp` (min 6 chars)                                                                           |
| `sendVerificationOtpSchema` | `email`, `type` (`sign-in`, `email-verification`, `forget-password`)                                   |
| `forgotPasswordSchema`      | `email`                                                                                                |
| `resetPasswordSchema`       | `email`, `otp`, `password`, `confirmPassword`                                                          |
| `updateProfileSchema`       | `name`                                                                                                 |
| `avatarUploadSchema`        | `FormData` with a `file` of 2 MB or less                                                               |
| `updatePasswordSchema`      | `currentPassword`, `newPassword`, `confirmPassword`                                                    |
| `deleteAccountSchema`       | `password?` (max 128)                                                                                  |
| `emailChangeSchema`         | `newEmail`, `otp` (six digits)                                                                         |
| `sessionIdSchema`           | `sessionId`                                                                                            |
| `notificationIdSchema`      | `id`                                                                                                   |
| `updatePreferencesSchema`   | `type` (`all`, `mentions`, `none`), `mobile`, `communicationEmails`, `socialEmails`, `marketingEmails` |
| `userIdSchema`              | `userId`                                                                                               |
| `setRoleSchema`             | `userId`, `role`                                                                                       |
| `banUserSchema`             | `userId`, `reason?` (max 200), `days?` (1 to 365; omit for permanent)                                  |

The password rules are the same everywhere: 8 to 64 characters, one uppercase
letter and one number (`src/shared/lib/validators/common.ts`). Email addresses use
Zod's email validator.

## Result shape

Actions return next-safe-action's result object:

```ts
{
  data?: ...,
  serverError?: string,                       // ActionError / APIError message, or "Internal server error."
  validationErrors?: { formErrors: string[], fieldErrors: Record<string, string[]> },
}
```

Actions that call `redirect()` don't return when they succeed.
