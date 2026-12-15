# Makefile

Shortcuts for everyday work. The `package.json` scripts stay the source of truth
for single commands. The `Makefile` wraps them and adds multi-step workflows such
as first-time setup and a local database reset. The underlying pnpm commands are
on the [Scripts](scripts.md) page.

```bash
make            # same as make help: lists every target
make setup      # first-time setup
make dev
```

You need GNU make (or the make 3.81 that ships with macOS), `bash`, and the
`openssl` command for `make env`. Linux and macOS are supported. On Windows, use
WSL.

## Workflows

| Target     | What it does                                                                                                                    |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `setup`    | `env`, then `docker-up`, `install` and `db-migrate`. Run it once after cloning                                                  |
| `check`    | `typecheck`, `lint` and `test`. Run it before opening a PR                                                                      |
| `ci`       | `check`, then a build with `SKIP_ENV_VALIDATION=1` and `pnpm audit --prod --audit-level high` (the CI jobs that need no Docker) |
| `e2e`      | `build`, then Playwright. Needs `make docker-up` and `make db-migrate` first                                                    |
| `db-reset` | **Destructive.** `docker compose down -v`, `up -d --wait`, then migrate                                                         |

After `make setup`, run `make dev`, and run `make db-seed` in another terminal.

## Targets

### Setup

| Target    | Command or behavior                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `env`     | Copies `.env.example` to `.env` and fills `BETTER_AUTH_SECRET` with `openssl rand -base64 32`. Does nothing if `.env` exists |
| `install` | `pnpm install --frozen-lockfile`                                                                                             |

### Develop

| Target   | Command                                           |
| -------- | ------------------------------------------------- |
| `dev`    | `pnpm dev`                                        |
| `build`  | `pnpm build`                                      |
| `start`  | `pnpm start` (run `make build` first)             |
| `ui-add` | `pnpm ui:add <component>`: `make ui-add c=dialog` |

### Quality

| Target       | Command              |
| ------------ | -------------------- |
| `lint`       | `pnpm lint`          |
| `fix`        | `pnpm lint:fix`      |
| `typecheck`  | `pnpm typecheck`     |
| `test`       | `pnpm test`          |
| `test-watch` | `pnpm test:watch`    |
| `coverage`   | `pnpm test:coverage` |

### Database

| Target        | Command                                       |
| ------------- | --------------------------------------------- |
| `db-migrate`  | `pnpm db:migrate`                             |
| `db-generate` | `pnpm db:generate`                            |
| `db-push`     | `pnpm db:push` (throwaway databases only)     |
| `db-studio`   | `pnpm db:studio`                              |
| `db-seed`     | `pnpm db:seed` (needs the dev server running) |
| `db-reset`    | see Workflows. Asks for confirmation          |

`db-reset` removes **all** volumes of the compose project, which today is only the
Postgres data volume. It asks `[y/N]` first. Pass `CONFIRM=1` to skip the prompt,
for example in scripts. When it finishes, run `make db-seed` again to recreate the
admin account.

### Docker: local services

| Target        | Command                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------- |
| `docker-up`   | `docker compose up -d --wait`: Postgres, Valkey, REST shim, Mailpit. Waits for healthchecks |
| `docker-down` | `docker compose down` (keeps the data volume)                                               |
| `docker-ps`   | `docker compose --profile app ps`                                                           |
| `docker-logs` | follows the logs; limit it with `s=<service>`: `make docker-logs s=postgres`                |

### Docker: full stack and images

| Target                 | Command                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `docker-app`           | `docker compose --profile app up -d --build`: services, migrate, then the app on port 3000                               |
| `docker-app-down`      | `docker compose --profile app down`                                                                                      |
| `docker-build`         | builds the app image with `NEXT_PUBLIC_*` build arguments                                                                |
| `docker-run`           | runs the image with `--env-file .env` on port 3000                                                                       |
| `docker-migrate-image` | builds the `migrator` target                                                                                             |
| `docker-migrate`       | builds the migrator image and runs it: `make docker-migrate DB_URL=postgresql://...`. Fails early if `DB_URL` is missing |

`docker-run` passes `.env` literally, so remove the quotes from values first. See
[Docker](../operations/docker.md#environment-files).

### Cleanup

| Target      | Removes                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `clean`     | `.next`, `coverage`, `playwright-report`, `test-results`, `blob-report`, `tsconfig.tsbuildinfo` |
| `clean-all` | everything in `clean`, plus `node_modules`                                                      |

## Variables

Override them on the command line (`make docker-build IMAGE=my-app`) or in the
environment.

| Variable               | Default                 | Used by                                                         |
| ---------------------- | ----------------------- | --------------------------------------------------------------- |
| `PNPM`                 | `pnpm`                  | every pnpm-based target                                         |
| `COMPOSE`              | `docker compose`        | compose targets (set to `docker-compose` for the legacy binary) |
| `IMAGE`                | `nextjs-boilerplate`    | `docker-build`, `docker-run`                                    |
| `MIGRATE_IMAGE`        | `<IMAGE>-migrate`       | `docker-migrate-image`, `docker-migrate`                        |
| `NEXT_PUBLIC_APP_URL`  | `http://localhost:3000` | `docker-build` (baked into the bundle)                          |
| `NEXT_PUBLIC_APP_NAME` | `Acme`                  | `docker-build` (baked into the bundle)                          |
| `CONFIRM`              | empty                   | set to `1` to skip the `db-reset` prompt                        |
| `c`                    |                         | `ui-add`: component name                                        |
| `s`                    | empty                   | `docker-logs`: service name                                     |
| `DB_URL`               |                         | `docker-migrate`: target database                               |

`docker-build` isn't identical to `pnpm docker:build`. The pnpm script forwards
only `NEXT_PUBLIC_APP_URL`, and the make target also forwards
`NEXT_PUBLIC_APP_NAME`.

## Adding a target

1. Add a `.PHONY: name` line and the rule. Indent recipe lines with a **tab**.
2. Put a `## description` after the prerequisites. `make help` reads it.
3. Group it under a `##@ Section` heading.
4. If it wraps a pnpm script, call the script instead of copying its command.
5. Add it to this page.

Keep the file free of GNU-only features, so it works with the make on macOS.
