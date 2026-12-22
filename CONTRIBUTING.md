# Contributing

## Setup

```bash
cp .env.example .env
docker compose up -d      # postgres, valkey, mailpit, S3 storage
pnpm install
pnpm db:migrate           # or `pnpm db:push` for throwaway dev databases
pnpm dev
```

You need Node >= 26.15 and pnpm >= 12.29 (see `engines` in `package.json`).

## Branch names (enforced by the pre-commit hook)

Use `<type>/<description>`. The type is one of `feature`, `hotfix`, `bugfix`,
`refactor`, `test`, `chore` or `docs`. The description starts with a letter and
can contain letters, numbers and hyphens, for example `feature/user-avatars`.
`main` is allowed too. The check lives in `.husky/pre-commit`.

## Before you open a PR

```bash
pnpm typecheck && pnpm lint && pnpm deps:check && pnpm test
pnpm test:e2e             # needs `pnpm build`, Postgres, Mailpit and storage
```

- **Layering:** `app -> features -> server -> shared`, and code outside a
  feature imports only its `index.ts`, `server.ts` or `server/db-schema.ts`. See
  [Dependency rules](docs/contributing/code-conventions.md#dependency-rules).
- **Schema changes:** edit the feature's `server/db-schema.ts`, run
  `pnpm db:generate`, and commit the new folder it creates under `migrations/`.
- **New env vars:** add them to `src/shared/env/server.ts` (or `client.ts`),
  `.env.example` and the README table.
- **New feature:** follow "Adding a new feature" in the README.
  `src/features/notification` is a complete example (schema, repository,
  service, actions, hooks and UI).
- **Ownership:** never let user input decide who owns something. Ids that
  identify the current user always come from `ctx.user.id`, not from an
  action's input.

## More detail

See [`docs/`](docs/README.md), especially
[Development workflow](docs/contributing/development-workflow.md),
[Code conventions](docs/contributing/code-conventions.md) and
[Writing docs](docs/contributing/writing-docs.md). If your change affects
behavior, configuration or commands, update the docs in the same PR.
