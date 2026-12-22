# Scripts

The commands defined in `package.json`. Run them with `pnpm <script>`. The
[Makefile](makefile.md) wraps them and adds workflows such as `make setup`.

## Development

| Script  | Command                            | Description                                 |
| ------- | ---------------------------------- | ------------------------------------------- |
| `dev`   | `next dev`                         | Development server (Turbopack) on port 3000 |
| `build` | `next build`                       | Production build with standalone output     |
| `start` | `bash scripts/start-standalone.sh` | Serve the standalone build (see below)      |

`next start` doesn't work with `output: "standalone"`.
`scripts/start-standalone.sh` copies `public/` and `.next/static` next to
`.next/standalone/server.js` (the same assembly the Dockerfile does), loads `.env`
if there is one, and runs `node .next/standalone/server.js`. It's safe to run
repeatedly. Run `pnpm build` first.

## Quality

| Script             | Command                                             | Description                                                |
| ------------------ | --------------------------------------------------- | ---------------------------------------------------------- |
| `lint`             | `ultracite check`                                   | Biome lint and format check through Ultracite              |
| `lint:fix`         | `ultracite fix`                                     | Apply fixes                                                |
| `typecheck`        | `tsc --noEmit`                                      | Strict TypeScript checking                                 |
| `test`             | `vitest run`                                        | Unit tests, single run                                     |
| `test:watch`       | `vitest`                                            | Unit tests in watch mode                                   |
| `test:coverage`    | `vitest run --coverage`                             | Unit tests with v8 coverage                                |
| `test:integration` | `vitest run --config vitest.integration.config.mts` | Tests against a real Postgres. Run `pnpm db:migrate` first |
| `test:e2e`         | `playwright test`                                   | End-to-end tests. Needs a build, Postgres, Mailpit and S3  |
| `deps:check`       | `rev-dep config run`                                | Architecture and unused-code rules (see below)             |

`deps:check` reads `.rev-dep.config.jsonc`: layer boundaries, feature public
APIs, cycles, orphan files, unused exports and unused or missing dependencies.
rev-dep sends an anonymous usage event on each run. Set
`REV_DEP_TELEMETRY_OFF=true` to turn that off, as CI does. See
[Code conventions](../contributing/code-conventions.md#dependency-rules).

## Database

| Script        | Command                                         | Description                                                                                                                                                       |
| ------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `db:generate` | `drizzle-kit generate`                          | Write a SQL migration from schema changes                                                                                                                         |
| `db:migrate`  | `drizzle-kit migrate`                           | Apply pending migrations                                                                                                                                          |
| `db:push`     | `drizzle-kit push`                              | Push the schema without a migration. Throwaway databases only                                                                                                     |
| `db:studio`   | `drizzle-kit studio`                            | Open Drizzle Studio                                                                                                                                               |
| `db:seed`     | `tsx --conditions=react-server scripts/seed.ts` | Create the admin account (`admin@example.com`, random password printed once; set `SEED_ADMIN_PASSWORD` to choose) and demo notifications. Needs only the database |

## Docker

| Script         | Description                                                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| `docker:up`    | `docker compose up -d`: Postgres, Valkey, REST shim, Mailpit and S3 storage (no app)                            |
| `docker:down`  | `docker compose down`                                                                                           |
| `docker:build` | Build the app image as `nextjs-boilerplate`, forwarding `NEXT_PUBLIC_APP_URL` (default `http://localhost:3000`) |
| `docker:run`   | Run that image on port 3000 with `--env-file .env`                                                              |

To run the migrator and the app in compose too, use
`docker compose --profile app up -d --build`. See [Docker](../operations/docker.md).

## Tooling

| Script    | Command                      | Description                                                 |
| --------- | ---------------------------- | ----------------------------------------------------------- |
| `ui:add`  | `pnpm dlx shadcn@latest add` | Add a shadcn/ui component, for example `pnpm ui:add dialog` |
| `prepare` | `husky`                      | Installs the Git hooks after `pnpm install`                 |

## Git hooks

`.husky/pre-commit` checks the branch name, then runs `lint-staged`, which
executes `ultracite fix` on staged `js`, `jsx`, `ts`, `tsx`, `json`, `jsonc`,
`css`, `scss`, `md` and `mdx` files. See
[Development workflow](../contributing/development-workflow.md).

## Files in `scripts/`

| File                         | Purpose                                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------- |
| `seed.ts`                    | Admin account and demo data. Refuses to run in production unless `SEED_ALLOW_PRODUCTION=true` |
| `start-standalone.sh`        | Serves the standalone build locally and in CI                                                 |
| `dependency-rules.test.ts`   | Fails when a feature has no boundary in `.rev-dep.config.jsonc`                               |
| `husky-branch-regex.test.ts` | Tests the branch name rule in the pre-commit hook                                             |
