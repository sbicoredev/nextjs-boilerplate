# Contributing

## Setup

```bash
cp .env.example .env
docker compose up -d      # postgres + valkey + mailpit
pnpm install
pnpm db:migrate           # or `pnpm db:push` for throwaway dev databases
pnpm dev
```

Requires Node >= 26.15 and pnpm >= 12.29 (see `engines` in `package.json`).

## Branch names (enforced by the pre-commit hook)

`<type>/<description>` where type is one of `feature`, `hotfix`, `bugfix`,
`refactor`, `test`, `chore`, `docs`, and the description starts with a letter
and uses letters, numbers and hyphens, e.g. `feature/user-avatars`.
`main` is also allowed. The check lives in `.husky/pre-commit`.

## Before you open a PR

```bash
pnpm typecheck && pnpm lint && pnpm test
pnpm test:e2e             # needs `pnpm build`, Postgres and Mailpit running
```

- **Schema changes:** edit the feature's `server/db-schema.ts`, run
  `pnpm db:generate`, and commit the generated SQL **and** `migrations/meta`.
- **New env vars:** add to `src/shared/env/server.ts` (or `client.ts`),
  `.env.example` and the README table.
- **New feature:** follow "Adding a new feature" in the README;
  `src/features/notification` is a complete example (schema, repository,
  service, actions, hooks, UI).
- Keep user input out of ownership decisions: ids that identify the current
  user always come from `ctx.user.id`, never from an action's input.

## More detail

See [`docs/`](docs/README.md), in particular
[Development workflow](docs/contributing/development-workflow.md),
[Code conventions](docs/contributing/code-conventions.md) and
[Writing docs](docs/contributing/writing-docs.md). Update the docs in the same PR
when you change behaviour, configuration or commands.
