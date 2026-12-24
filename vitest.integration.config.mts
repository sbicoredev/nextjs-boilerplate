import { config } from "dotenv";
import { defineConfig } from "vitest/config";

import base from "./vitest.config.mts";

// Variables already set in the environment (CI) win over `.env`.
config({ quiet: true });

/**
 * Integration tests: real Postgres, no jsdom, real env validation (so
 * DB_URL and the rest of .env must be set, as in the CI e2e job).
 * Run with `pnpm test:integration` after `pnpm db:migrate`.
 */
export default defineConfig({
  resolve: base.resolve,
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.integration.test.ts"],
    env: {
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_APP_NAME: "Startline",
    },
    // One database, so one file at a time.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
