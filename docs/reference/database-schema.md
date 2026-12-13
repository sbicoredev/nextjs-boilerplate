# Database schema

PostgreSQL, managed with Drizzle. Source of truth:
`src/features/auth/server/db-schema.ts` and
`src/features/notification/server/db-schema.ts`. SQL history is in `migrations/`.

Column names are snake_case in SQL and camelCase in Drizzle. Timestamps are
`timestamp with time zone`.

## Entity relationships

```
user 1 ──< session
user 1 ──< account
user 1 ──< notification
user 1 ── 1 notification_preference
verification (standalone, keyed by identifier)
```

All foreign keys to `user.id` use `ON DELETE CASCADE`.

## better-auth tables

### `user`

| Column           | Type        | Notes                                        |
| ---------------- | ----------- | -------------------------------------------- |
| `id`             | text, PK    |                                              |
| `name`           | text        | not null                                     |
| `email`          | text        | not null, unique                             |
| `email_verified` | boolean     | not null, default `false`                    |
| `image`          | text        | profile picture URL                          |
| `created_at`     | timestamptz | not null, default now                        |
| `updated_at`     | timestamptz | not null, default now, updated automatically |
| `role`           | text        | admin plugin: `admin` or `user`              |
| `banned`         | boolean     | default `false`                              |
| `ban_reason`     | text        |                                              |
| `ban_expires`    | timestamptz | `null` for a permanent ban                   |

### `session`

| Column            | Type        | Notes                                |
| ----------------- | ----------- | ------------------------------------ |
| `id`              | text, PK    |                                      |
| `expires_at`      | timestamptz | not null                             |
| `token`           | text        | not null, unique                     |
| `created_at`      | timestamptz | not null, default now                |
| `updated_at`      | timestamptz | not null                             |
| `ip_address`      | text        | from the configured client IP header |
| `user_agent`      | text        | shown in the device list             |
| `user_id`         | text        | not null, FK to `user.id`, cascade   |
| `impersonated_by` | text        | admin plugin                         |

Index: `session_userId_idx` on `user_id`.

### `account`

One row per sign-in method linked to a user (credentials or OAuth provider).

| Column                                                | Type        | Notes                                                  |
| ----------------------------------------------------- | ----------- | ------------------------------------------------------ |
| `id`                                                  | text, PK    |                                                        |
| `account_id`                                          | text        | not null; provider's id for the user                   |
| `provider_id`                                         | text        | not null; for example `credential`, `google`, `github` |
| `user_id`                                             | text        | not null, FK to `user.id`, cascade                     |
| `access_token`, `refresh_token`, `id_token`           | text        | OAuth tokens                                           |
| `access_token_expires_at`, `refresh_token_expires_at` | timestamptz |                                                        |
| `scope`                                               | text        |                                                        |
| `password`                                            | text        | hashed (scrypt); null for OAuth accounts               |
| `created_at`, `updated_at`                            | timestamptz | not null                                               |

Index: `account_userId_idx` on `user_id`.

### `verification`

Short-lived records such as OTP codes (stored encrypted).

| Column                     | Type        | Notes                 |
| -------------------------- | ----------- | --------------------- |
| `id`                       | text, PK    |                       |
| `identifier`               | text        | not null              |
| `value`                    | text        | not null              |
| `expires_at`               | timestamptz | not null              |
| `created_at`, `updated_at` | timestamptz | not null, default now |

Index: `verification_identifier_idx` on `identifier`.

## Application tables

### `notification`

| Column       | Type        | Notes                                                         |
| ------------ | ----------- | ------------------------------------------------------------- |
| `id`         | text, PK    | default `crypto.randomUUID()`                                 |
| `user_id`    | text        | not null, FK to `user.id`, cascade                            |
| `title`      | text        | not null                                                      |
| `body`       | text        | not null                                                      |
| `status`     | text        | `unread` (default) or `read`                                  |
| `actions`    | jsonb       | array of `{ id, label, href, style? }`; `href` is same-origin |
| `created_at` | timestamptz | not null, default now                                         |

Index: `notification_user_id_created_at_idx` on `(user_id, created_at)`.

### `notification_preference`

| Column                 | Type        | Notes                               |
| ---------------------- | ----------- | ----------------------------------- |
| `user_id`              | text, PK    | FK to `user.id`, cascade            |
| `type`                 | text        | `all` (default), `mentions`, `none` |
| `mobile`               | boolean     | default `false`                     |
| `communication_emails` | boolean     | default `false`                     |
| `social_emails`        | boolean     | default `true`                      |
| `marketing_emails`     | boolean     | default `false`                     |
| `updated_at`           | timestamptz | not null, updated automatically     |

Security emails are always sent and are not stored; the service reports
`securityEmails: true`. A user without a row gets the defaults from
`notification-service.ts`.

## Migrations

| File                           | Adds                                         |
| ------------------------------ | -------------------------------------------- |
| `0000_create_auth_schemas.sql` | `user`, `session`, `account`, `verification` |
| `0001_add_notifications.sql`   | `notification`, `notification_preference`    |

See [Database and migrations](../guides/database-and-migrations.md) for how to
add more.
