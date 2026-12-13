# Adding a feature

`src/features/notification` is a complete, working feature: schema, repository,
service, actions, hooks and UI. This guide walks through building a new
user-owned feature in the same shape. The running example is a `bookmark`
feature.

## 1. Define the table

`src/features/bookmark/server/db-schema.ts`

```ts
import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { user } from "~/features/auth/server/db-schema";

export const bookmark = pgTable(
  "bookmark",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("bookmark_user_id_created_at_idx").on(table.userId, table.createdAt),
  ]
);
```

Re-export it from `src/server/db/schema.ts`:

```ts
export * from "~/features/bookmark/server/db-schema";
```

Generate and commit the migration (the SQL file **and** `migrations/meta`):

```bash
pnpm db:generate
pnpm db:migrate
```

## 2. Write the repository

`server/repository.ts`: queries only, each taking the owner id explicitly.

```ts
import "server-only";

import { and, desc, eq } from "drizzle-orm";

import { db } from "~/server/db/client";

import { bookmark } from "./db-schema";

export function listByUser(userId: string, limit: number) {
  return db
    .select()
    .from(bookmark)
    .where(eq(bookmark.userId, userId))
    .orderBy(desc(bookmark.createdAt))
    .limit(limit);
}

export function remove(userId: string, id: string) {
  return db
    .delete(bookmark)
    .where(and(eq(bookmark.userId, userId), eq(bookmark.id, id)))
    .returning({ id: bookmark.id });
}
```

## 3. Write the service

`server/bookmark-service.ts`: business logic, mapping rows to serialisable
types, and `ActionError` for expected failures.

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

`schemas.ts`: Zod 4 schemas. **No `userId` field**; the user comes from the
session.

```ts
import { z } from "zod";

export const bookmarkIdSchema = z.object({ id: z.string().min(1) });
export const createBookmarkSchema = z.object({
  url: z.url({ protocol: /^https?$/u }),
});
```

## 5. Write the actions

`actions/bookmark-action.ts`: pick the client that gives the right guarantees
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
sign-in style flows that must be limited by IP.

## 6. Add hooks

`hooks/use-bookmarks.ts`: TanStack Query. Turn `serverError` into a thrown
`Error` so the global toast handler fires. Copy
`src/features/notification/hooks/use-notifications.ts` for optimistic updates.

Server Components should read through the service and pass the result as
`initialData`. Only mutations go through actions.

## 7. Build the UI and the public API

Put components in `components/` and export only client-safe symbols from
`index.ts`. Keep `server/` modules out of that barrel, and import them directly
(`~/features/bookmark/server/bookmark-service`) from server code.

## 8. Add the page and navigation

```tsx
// src/app/(dashboard)/dashboard/bookmarks/page.tsx
export default async function BookmarksPage() {
  const user = await requireUser();
  const items = await listBookmarks(user.id);
  return <Bookmarks initialData={items} />;
}
```

Add an entry to `dashboardNav` in `src/configs/dashboard-config.ts`. For an
admin page set `adminOnly: true` **and** call `requireAdmin()` in the page.

## 9. Test it

- Unit tests next to the code. `schemas.test.ts` is the pattern.
- An e2e spec in `e2e/` for any user flow.

See [Testing](testing.md).

## Checklist

- [ ] Table re-exported from `src/server/db/schema.ts`
- [ ] Migration generated and committed with `migrations/meta`
- [ ] Every repository function takes the owner id and uses it in `WHERE`
- [ ] No `userId` in any input schema
- [ ] Each action has `metadata({ actionName })` and the correct client
- [ ] Barrel exports nothing server-only
- [ ] Page guarded (`requireUser` / `requireAdmin`), nav entry added
- [ ] New environment variables added to the env schema, `.env.example` and the
      [reference](../reference/environment-variables.md)
- [ ] Tests added; `pnpm typecheck && pnpm lint && pnpm test` pass
- [ ] Docs updated if behaviour or configuration changed
