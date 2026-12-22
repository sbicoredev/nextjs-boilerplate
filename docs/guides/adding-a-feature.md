# Adding a feature

`src/features/notification` is a complete, working feature: schema, repository,
service, actions, hooks and UI. This guide builds a new user-owned feature in the
same shape, using a `bookmark` feature as the running example.

## 1. Define the table

`src/features/bookmark/server/db-schema.ts`

```ts
import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { users } from "~/features/auth/server/db-schema";

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("bookmarks_user_id_created_at_idx").on(table.userId, table.createdAt),
  ]
);
```

Re-export it from `src/server/db/schema.ts`:

```ts
export * from "~/features/bookmark/server/db-schema";
```

Generate the migration, commit it (it's a new folder under `migrations/`), and
apply it:

```bash
pnpm db:generate
pnpm db:migrate
```

## 2. Write the repository

`server/repository.ts` holds queries only, and each one takes the owner id
explicitly.

```ts
import "server-only";

import { and, desc, eq } from "drizzle-orm";

import { db } from "~/server/db/client";

import { bookmarks } from "./db-schema";

export function listByUser(userId: string, limit: number) {
  return db
    .select()
    .from(bookmarks)
    .where(eq(bookmarks.userId, userId))
    .orderBy(desc(bookmarks.createdAt))
    .limit(limit);
}

export function remove(userId: string, id: string) {
  return db
    .delete(bookmarks)
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.id, id)))
    .returning({ id: bookmarks.id });
}
```

## 3. Write the service

`server/bookmark-service.ts` holds the business logic. It turns rows into types
that can be serialized, and throws `ActionError` for failures you expect.

```ts
import "server-only";

import { ActionError } from "~/server/actions/action-error";

import * as repository from "./repository";

export async function deleteBookmark(userId: string, id: string) {
  const rows = await repository.remove(userId, id);
  if (rows.length === 0) {
    throw new ActionError("Bookmark not found.");
  }
}
```

## 4. Define the schemas

`schemas.ts` holds the Zod 4 schemas. **Don't add a `userId` field.** The user
comes from the session.

```ts
import { z } from "zod";

export const bookmarkIdSchema = z.object({ id: z.string().min(1) });
export const createBookmarkSchema = z.object({
  url: z.url({ protocol: /^https?$/u }),
});
```

## 5. Write the actions

`actions/bookmark-action.ts`. Pick the client that gives the guarantees you need
(see [Server actions](../architecture/server-actions.md)).

```ts
"use server";

import { rateLimitedAuthenticatedAction } from "~/server/actions/client";

import { bookmarkIdSchema } from "../schemas";
import { deleteBookmark } from "../server/bookmark-service";

export const deleteBookmarkAction = rateLimitedAuthenticatedAction
  .metadata({ actionName: "deleteBookmarkAction" })
  .inputSchema(bookmarkIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    await deleteBookmark(ctx.user.id, parsedInput.id);
  });
```

Use `adminAction` for admin-only mutations. Use `authRoutesActionClient` only for
sign-in style flows that need an IP-based limit.

Add the action to the lists in `src/features/action-authorization.test.ts`. That
test fails until you do, and then proves that anonymous callers (and non-admins,
for admin actions) are rejected. It also counts the action files, so update that
number and mock the new service there.

## 6. Add hooks

`hooks/use-bookmarks.ts` is where the TanStack Query hooks go. Turn `serverError`
into a thrown `Error`, so the global toast handler fires. If you want optimistic
updates, copy `src/features/notification/hooks/use-notifications.ts`.

Server Components should read through the service and pass the result in as
`initialData`. Only mutations go through actions.

## 7. Build the UI and the public API

Put the components in `components/` (build forms from the pieces in
[Forms](forms.md)), and export only client-safe symbols from `index.ts`. Keep
`server/` modules out of that barrel. If code outside the feature has to call a
service, add a `server.ts` that re-exports it, and import that from server code
(`~/features/bookmark/server`).

## 8. Add the dependency rule

In `.rev-dep.config.jsonc`, add the feature to `moduleBoundaries`:

```jsonc
{
  "name": "feature-bookmark",
  "pattern": "src/features/bookmark/**/*",
  "deny": ["src/features/**/*"],
  "denyIgnore": [
    "src/features/bookmark/**/*",
    "src/features/*/index.ts",
    "src/features/*/server.ts",
    "src/features/*/server/db-schema.ts"
  ]
}
```

It lets the feature import itself and only the public API of other features.
`scripts/dependency-rules.test.ts` fails until the entry exists, and
`pnpm deps:check` fails if anything outside imports
`~/features/bookmark/server/bookmark-service`.

## 9. Add the page and navigation

```tsx
// src/app/(dashboard)/dashboard/bookmarks/page.tsx
export default async function BookmarksPage() {
  const user = await requireUser();
  const items = await listBookmarks(user.id);
  return <Bookmarks initialData={items} />;
}
```

Add an entry to `dashboardNav` in `src/configs/dashboard-config.ts`. For an
admin page, set `adminOnly: true` **and** call `requireAdmin()` in the page.

## 10. Test it

- Write unit tests next to the code. `schemas.test.ts` is the pattern to follow.
- Add an e2e spec in `e2e/` for any user flow.

See [Testing](testing.md).

## Checklist

- [ ] Table re-exported from `src/server/db/schema.ts`
- [ ] Migration generated and committed (the whole new folder in `migrations/`)
- [ ] Every repository function takes the owner id and uses it in `WHERE`
- [ ] No `userId` in any input schema
- [ ] Each action has `metadata({ actionName })` and the right client
- [ ] The barrel exports nothing server-only
- [ ] `moduleBoundaries` entry added, and `pnpm deps:check` passes
- [ ] Actions listed in `action-authorization.test.ts`
- [ ] Page guarded (`requireUser` / `requireAdmin`), nav entry added
- [ ] New environment variables added to the env schema, `.env.example` and the
      [reference](../reference/environment-variables.md)
- [ ] Tests added; `pnpm typecheck && pnpm lint && pnpm test` pass
- [ ] Docs updated if behavior or configuration changed
