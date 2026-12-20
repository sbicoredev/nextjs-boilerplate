import { defineRelations } from "drizzle-orm";

import * as schema from "./schema";

// The `many` side names the related table; the matching `one` side carries the
// foreign key. (Previously both `many` entries pointed at `users`, which would
// have resolved `user.sessions` to the wrong table.)
export const relations = defineRelations(schema, (r) => ({
  users: {
    sessions: r.many.sessions(),
    accounts: r.many.accounts(),
  },
  sessions: {
    user: r.one.users({
      from: r.sessions.userId,
      to: r.users.id,
      optional: false,
    }),
  },
  accounts: {
    user: r.one.users({
      from: r.accounts.userId,
      to: r.users.id,
      optional: false,
    }),
  },
}));
