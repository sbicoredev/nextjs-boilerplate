# Database and migrations

How to change the schema, apply migrations and work with the local database.

## The normal workflow

1. Edit the table in the feature's `server/db-schema.ts`.
2. Make sure the table is exported from `src/server/db/schema.ts`.
3. Generate a migration:

   ```bash
   pnpm db:generate
   ```

4. Read the SQL it generated in `migrations/`. Check that it does what you meant,
   especially for renames (Drizzle may generate a drop and an add) and for
   `NOT NULL` columns on tables that already have rows.
5. Apply it:

   ```bash
   pnpm db:migrate
   ```

6. Commit the whole new folder under `migrations/`. It's named with a timestamp
   and holds a `migration.sql` file and a `snapshot.json` file. The snapshot is
   what Drizzle compares against the next time you generate a migration.

Never edit a migration that has already been applied somewhere else. Add a new
one instead.

## Quick iteration

On a throwaway local database you can skip the migration files:

```bash
pnpm db:push
```

Don't use it on shared or production databases, and don't commit schema changes
without generating a migration afterwards.

`pnpm db:studio` opens Drizzle Studio, where you can browse the data.

## Resetting local data

```bash
pnpm docker:down
docker volume ls                 # find the postgres-data volume (prefixed by the compose project name)
docker volume rm <volume name>
pnpm docker:up
pnpm db:migrate
pnpm db:seed                     # with pnpm dev running
```

`make db-reset` does the same in one step. See the
[Makefile reference](../reference/makefile.md).

## Changing the better-auth schema

The better-auth tables (`users`, `sessions`, `accounts` and `verifications`) are
defined in `src/features/auth/server/db-schema.ts`. Suppose you add a
better-auth plugin that needs new fields. Update that file to match what the
plugin expects (the better-auth CLI can print the schema it needs), then
generate a migration as usual.

## Applying migrations in other environments

| Where          | How                                                          |
| -------------- | ------------------------------------------------------------ |
| Local          | `pnpm db:migrate`                                            |
| Docker compose | the `migrate` service runs first and must exit successfully  |
| CI end-to-end  | `pnpm db:migrate` against the Postgres service container     |
| Production     | run the `migrator` image as a one-off job before each deploy |

The runtime image doesn't contain `drizzle-kit`. Build and run the migrator
instead:

```bash
docker build --target migrator -t nextjs-boilerplate-migrate .
docker run --rm -e DB_URL=postgresql://user:pass@host:5432/db nextjs-boilerplate-migrate
```

CI publishes the same image as `ghcr.io/<owner>/<repo>-migrate`.

## Safe schema changes

Deploys overlap. For a short time, the old version of the app runs against the
new schema. Prefer changes that work with both:

- **Add, then backfill, then constrain.** Add a nullable column, deploy code that
  writes to it, backfill the old rows, and add `NOT NULL` in a later migration.
- **Rename in steps.** Add the new column, copy the data, switch the reads over,
  and drop the old column later.
- **Drop last.** Remove the code that uses a column before you drop it.

## Seed data

`pnpm db:seed` (`scripts/seed.ts`) creates the admin account and two demo
notifications. It needs the dev server running, because it signs up through the
real HTTP endpoint. Extend it for your own fixtures, and keep the production
guard at the top of the file.

## Connection settings

`DB_URL` is the only database setting you configure through the environment. The
pool itself is set up in `src/server/db/client.ts`: at most 10 connections, a
30 s idle timeout, a 5 s wait to get a connection and a 30 s statement timeout.
If you need different limits, SSL options or a read replica, change that file.
Managed Postgres providers usually need `?sslmode=require` in the connection
string.
