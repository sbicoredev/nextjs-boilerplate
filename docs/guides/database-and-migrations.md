# Database and migrations

How to change the schema, apply migrations and work with the local database.

## The normal workflow

1. Edit the table in the feature's `server/db-schema.ts`.
2. Make sure the table is exported from `src/server/db/schema.ts`.
3. Generate a migration:

   ```bash
   pnpm db:generate
   ```

4. Read the generated SQL in `migrations/`. Check it does what you meant,
   especially renames (Drizzle may generate drop and add) and `NOT NULL`
   columns on tables that already have rows.
5. Apply it:

   ```bash
   pnpm db:migrate
   ```

6. Commit **both** the new `.sql` file and the changes under `migrations/meta/`
   (`_journal.json` and the snapshot). The journal is what orders migrations.

Never edit a migration that has already been applied elsewhere. Add a new one.

## Quick iteration

For a throwaway local database you can skip migration files:

```bash
pnpm db:push
```

Do not use it against shared or production databases, and do not commit schema
changes without generating a migration afterwards.

`pnpm db:studio` opens Drizzle Studio for browsing data.

## Resetting local data

```bash
pnpm docker:down
docker volume ls                 # find the postgres-data volume (prefixed by the compose project name)
docker volume rm <volume name>
pnpm docker:up
pnpm db:migrate
pnpm db:seed                     # with pnpm dev running
```

## Changing the better-auth schema

better-auth tables (`user`, `session`, `account`, `verification`) are defined in
`src/features/auth/server/db-schema.ts`. After adding a better-auth plugin that
needs new fields, update that file to match what the plugin expects (the
better-auth CLI can print the required schema), then generate a migration as
usual.

## Applying migrations in other environments

| Where                | How                                                                  |
| -------------------- | -------------------------------------------------------------------- |
| Local                | `pnpm db:migrate`                                                    |
| Docker compose       | the `migrate` service runs first and must exit successfully          |
| CI end-to-end        | `pnpm db:migrate` against the Postgres service container             |
| Production           | run the `migrator` image as a one-off job before each deploy         |

The runtime image does not contain `drizzle-kit`. Build and run the migrator:

```bash
docker build --target migrator -t nextjs-boilerplate-migrate .
docker run --rm -e DB_URL=postgresql://user:pass@host:5432/db nextjs-boilerplate-migrate
```

CI publishes the same image as `ghcr.io/<owner>/<repo>-migrate`.

## Safe schema changes

Deploys overlap: for a short time the old app version runs against the new
schema. Prefer changes that are compatible with both:

- **Add, then backfill, then constrain.** Add a nullable column, deploy code that
  writes it, backfill, then add `NOT NULL` in a later migration.
- **Rename in steps.** Add the new column, copy, switch reads, drop the old one
  later.
- **Drop last.** Remove code that uses a column before dropping it.

## Seed data

`pnpm db:seed` (`scripts/seed.ts`) creates the admin account and two demo
notifications. It needs the dev server running because it signs up through the
real HTTP endpoint. Extend it for your own fixtures; keep the production guard
at the top of the file.

## Connection settings

`DB_URL` is the only database setting. The `pg` pool uses its defaults; if you
need limits, SSL options or a read replica, change
`src/server/db/client.ts`. Managed Postgres providers usually need
`?sslmode=require` in the connection string.
