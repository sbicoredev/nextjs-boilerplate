# Data layer

PostgreSQL, accessed through [Drizzle ORM](https://orm.drizzle.team) and the
`pg` driver.

## Client

`src/server/db/client.ts` creates one `pg` `Pool` from `DB_URL` and wraps it with
Drizzle (`drizzle({ client })`). In development the pool is cached on
`globalThis`, so hot reloads don't open a new connection every time.

The module is `server-only`, so a script that imports it runs with
`--conditions=react-server` (as `pnpm db:seed` does). An `error` listener on the
pool reports dropped idle connections through `reportError` with the scope
`db-pool`.

The pool settings are set in that file:

| Setting                   | Value                  |
| ------------------------- | ---------------------- |
| Max connections           | 10                     |
| Idle timeout              | 30 s                   |
| Connection (acquire) wait | 5 s                    |
| Statement timeout         | 30 s                   |
| `application_name`        | `NEXT_PUBLIC_APP_NAME` |

```ts
import { client, db, table } from "~/server/db/client";
```

- `db` is the Drizzle instance.
- `table` is the schema module, for code that wants every table.
- `client` is the underlying `Pool`.

`src/server/db/relations.ts` defines Drizzle relations for `users`, `sessions`
and `accounts`, and the client passes them to `drizzle()`. The application code
uses the query builder (`db.select()`, `db.insert()`).

## Schema ownership

Each feature owns its tables, in `features/<name>/server/db-schema.ts`.
`src/server/db/schema.ts` re-exports them so Drizzle Kit and the client see one
schema:

```ts
export * from "~/features/auth/server/db-schema";
export * from "~/features/notification/server/db-schema";
```

A new feature has to add its export here, or `pnpm db:generate` won't see its
tables.

The tables today are `users`, `sessions`, `accounts` and `verifications`
(better-auth), plus `notifications` and `notification_preferences`. See the
[database schema](../reference/database-schema.md).

The better-auth tables follow better-auth's own schema. If you add a better-auth
plugin that needs more columns or tables, update
`features/auth/server/db-schema.ts` to match.

## Repository and service split

```mermaid
flowchart LR
    Action --> Service --> Repository --> DB[("db")]
```

- **Repository** (`repository.ts`): queries only. Every function takes the owner
  id (`userId`, or later `organizationId`) and puts it in the `WHERE` clause, so
  a caller can never read or change another user's rows by guessing an id.
  Mutations that target one row use `.returning()`, so the service can tell when
  nothing was found.
- **Service** (`<name>-service.ts`): business logic, plus turning rows into types
  that can be serialized (dates become ISO strings). It throws `ActionError` for
  expected failures. Other server code can call it too. The sign-up hook, for
  example, calls `createNotification(userId, ...)` with no client-facing action
  involved.
- **better-auth services**: for auth, settings and admin, the service layer wraps
  `auth.api.*` calls instead of Drizzle queries.

Server Components call services directly (the dashboard layout calls
`getNotificationSummary`, for example). Only mutations go through actions.

## Migrations

Drizzle Kit generates the SQL migrations into `migrations/`, and you commit
them. Each migration is its own timestamped folder holding a `migration.sql` file
and a `snapshot.json` file.

```bash
pnpm db:generate      # diff the schema and write a new migration
pnpm db:migrate       # apply pending migrations
```

There's one migration so far, `20261213120430_initial_schemas`, which creates all
six tables.

`pnpm db:push` applies the schema without writing a migration, and it's only for
throwaway development databases. In production, migrations run as a one-off job
from the Docker `migrator` target. See [Docker](../operations/docker.md) and the
[migration guide](../guides/database-and-migrations.md).

`drizzle.config.ts` loads `.env` with `dotenv` and reads `DB_URL`. The schema path
is `src/server/db/schema.ts`, and the output directory is `migrations/`.

## Conventions

- Table names are plural (`users`, `notifications`) and column names are
  snake_case.
- Primary keys are `text`. better-auth generates its own ids, and app tables use
  `crypto.randomUUID()` as the default.
- Timestamps use `timestamp with time zone`. `updated_at` columns use
  `$onUpdate`.
- User-owned tables reference `users.id` with `onDelete: "cascade"`, so deleting
  a user (or an account) removes their data.
- Add an index for the foreign key and for the sort you use most, for example
  `notifications_user_id_created_at_idx` on `(user_id, created_at)`.
- Use `jsonb` with `.$type<T>()` for structured data that you rarely query, such
  as notification actions.
