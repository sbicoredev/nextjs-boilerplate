import "server-only";

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { clientEnv } from "~/env/client";
import { serverEnv } from "~/env/server";
import { reportError } from "~/lib/error-reporter";

import { relations } from "./relations";

const DEFAULT_POOL_SIZE = 10;
const DEFAULT_IDLE_TIMEOUT_MS = 30_000;
const DEFAULT_ACQUIRE_TIMEOUT_MS = 5000;
const DEFAULT_STATEMENT_TIMEOUT_MS = 30_000;

/**
 * Cache the database connection in development. This avoids creating a new connection on every HMR
 * update.
 */
const globalForDb = globalThis as unknown as {
  client: Pool | undefined;
};

export const client =
  globalForDb.client ??
  new Pool({
    connectionString: serverEnv.DB_URL,
    max: DEFAULT_POOL_SIZE,
    idleTimeoutMillis: DEFAULT_IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: DEFAULT_ACQUIRE_TIMEOUT_MS,
    statement_timeout: DEFAULT_STATEMENT_TIMEOUT_MS,
    application_name: clientEnv.NEXT_PUBLIC_APP_NAME,
  });

// An idle connection can drop (database restart, network). Without a listener
// node-postgres emits an unhandled "error" event.
if (!globalForDb.client) {
  client.on("error", (error) => {
    reportError(error, { scope: "db-pool" });
  });
}

if (serverEnv.NODE_ENV !== "production") {
  globalForDb.client = client;
}

export const db = drizzle({ client, relations });
