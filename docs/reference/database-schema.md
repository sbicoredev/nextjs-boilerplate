# Database schema

PostgreSQL, managed with Drizzle. The source of truth is
`src/features/auth/server/db-schema.ts` and
`src/features/notification/server/db-schema.ts`. The SQL history is in
`migrations/`.

Table names are plural. Column names are snake_case in SQL and camelCase in
Drizzle. Timestamps are `timestamp with time zone`.

## Entity relationships

```mermaid
erDiagram
    users ||--o{ sessions : has
    users ||--o{ accounts : has
    users ||--o{ notifications : has
    users ||--o| notification_preferences : has
    verifications {
        text identifier
        text value
    }
```

`verifications` stands alone: it's keyed by `identifier` (usually an email) and
isn't linked to a user. All foreign keys to `users.id` use `ON DELETE CASCADE`.

## better-auth tables

### `users`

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

### `sessions`

| Column            | Type        | Notes                                |
| ----------------- | ----------- | ------------------------------------ |
| `id`              | text, PK    |                                      |
| `expires_at`      | timestamptz | not null                             |
| `token`           | text        | not null, unique                     |
| `created_at`      | timestamptz | not null, default now                |
| `updated_at`      | timestamptz | not null                             |
| `ip_address`      | text        | from the configured client IP header |
| `user_agent`      | text        | shown in the device list             |
| `user_id`         | text        | not null, FK to `users.id`, cascade  |
| `impersonated_by` | text        | admin plugin                         |

Index: `sessions_userId_idx` on `user_id`.

### `accounts`

One row for each sign-in method linked to a user (credentials or an OAuth
provider).

| Column                                                | Type        | Notes                                                             |
| ----------------------------------------------------- | ----------- | ----------------------------------------------------------------- |
| `id`                                                  | text, PK    |                                                                   |
| `account_id`                                          | text        | not null; the provider's id for the user                          |
| `provider_id`                                         | text        | not null; for example `credential`, `google`, `github`            |
| `user_id`                                             | text        | not null, FK to `users.id`, cascade                               |
| `access_token`, `refresh_token`, `id_token`           | text        | OAuth tokens                                                      |
| `access_token_expires_at`, `refresh_token_expires_at` | timestamptz |                                                                   |
| `scope`                                               | text        |                                                                   |
| `password`                                            | text        | hashed (scrypt); null for OAuth accounts                          |
| `created_at`, `updated_at`                            | timestamptz | `created_at` has a default of now; `updated_at` is set by the app |

Index: `accounts_userId_idx` on `user_id`.

### `verifications`

Short-lived records such as OTP codes (stored encrypted).

| Column                     | Type        | Notes                 |
| -------------------------- | ----------- | --------------------- |
| `id`                       | text, PK    |                       |
| `identifier`               | text        | not null              |
| `value`                    | text        | not null              |
| `expires_at`               | timestamptz | not null              |
| `created_at`, `updated_at` | timestamptz | not null, default now |

Index: `verifications_identifier_idx` on `identifier`.

## Application tables

### `notifications`

| Column       | Type        | Notes                                                         |
| ------------ | ----------- | ------------------------------------------------------------- |
| `id`         | text, PK    | default `crypto.randomUUID()`                                 |
| `user_id`    | text        | not null, FK to `users.id`, cascade                           |
| `title`      | text        | not null                                                      |
| `body`       | text        | not null                                                      |
| `status`     | text        | `unread` (default) or `read`                                  |
| `actions`    | jsonb       | array of `{ id, label, href, style? }`; `href` is same-origin |
| `created_at` | timestamptz | not null, default now                                         |

Index: `notifications_user_id_created_at_idx` on `(user_id, created_at)`.

### `notification_preferences`

| Column                 | Type        | Notes                               |
| ---------------------- | ----------- | ----------------------------------- |
| `user_id`              | text, PK    | FK to `users.id`, cascade           |
| `type`                 | text        | `all` (default), `mentions`, `none` |
| `mobile`               | boolean     | default `false`                     |
| `communication_emails` | boolean     | default `false`                     |
| `social_emails`        | boolean     | default `true`                      |
| `marketing_emails`     | boolean     | default `false`                     |
| `updated_at`           | timestamptz | not null, updated automatically     |

Security emails are always sent, and they aren't stored. The service reports
`securityEmails: true`. A user without a row gets the defaults from
`notification-service.ts`.

## Migrations

| Folder                            | Adds                                                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `20261213120430_initial_schemas/` | `users`, `sessions`, `accounts`, `verifications`, `notifications` and `notification_preferences`, with their indexes and foreign keys |

Each folder holds a `migration.sql` file and a `snapshot.json` file. See
[Database and migrations](../guides/database-and-migrations.md) for how to add
more.
