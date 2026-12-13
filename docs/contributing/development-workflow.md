# Development workflow

How to propose a change to this repository. The short version lives in
[`CONTRIBUTING.md`](../../CONTRIBUTING.md); this page has the detail.

## Setup

Follow [Installation](../getting-started/installation.md). In short:

```bash
cp .env.example .env
pnpm docker:up
pnpm install
pnpm db:migrate
pnpm dev
```

Requires Node >= 26.15 and pnpm >= 12.29. `pnpm install` also installs the Husky
hooks (the `prepare` script).

## Branch names

Enforced by `.husky/pre-commit`, which rejects the commit otherwise.

Format: `<type>/<description>`

- Types: `feature`, `hotfix`, `bugfix`, `refactor`, `test`, `chore`, `docs`.
- The description starts with a letter and uses letters, numbers and hyphens.
- `main` is also allowed.

```
feature/user-avatars
bugfix/fix-login-error
docs/add-deployment-guide
chore/update-docker-compose
```

Not allowed: `feature/Add_avatars` (underscore), `feature/123-avatars` (starts with
a digit), `fix/login` (unknown type), `my-branch` (no type).

## What runs on commit

`lint-staged` runs `ultracite fix` on staged files with these extensions: `js`,
`jsx`, `ts`, `tsx`, `json`, `jsonc`, `css`, `scss`, `md`, `mdx`. Fixes are applied
to the staged files automatically. Commits are not type-checked or tested locally,
so run the checks below yourself.

## Before opening a pull request

```bash
pnpm typecheck && pnpm lint && pnpm test
pnpm test:e2e        # when you touched auth, routing, the proxy or headers
```

`pnpm test:e2e` needs `pnpm build`, Postgres and Mailpit running. CI runs the same
checks plus a build, Docker image scans and a dependency audit. See
[CI/CD](../operations/ci-cd.md).

### Checklist (from the PR template)

- [ ] `pnpm typecheck`, `pnpm lint` and `pnpm test` pass
- [ ] New or changed behaviour has tests (unit, or e2e for user flows)
- [ ] New environment variables are in `src/shared/env/*`, `.env.example` and the
      documentation
- [ ] Schema changes include a generated migration (`pnpm db:generate`)
- [ ] No secrets, tokens or personal data in code, logs or fixtures

Add to that list: documentation updated when behaviour, configuration or commands
change. See [Writing docs](writing-docs.md).

## Common changes

| Change               | What to do                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema               | Edit the feature's `server/db-schema.ts`, run `pnpm db:generate`, commit the SQL **and** `migrations/meta`. See [Database and migrations](../guides/database-and-migrations.md) |
| Environment variable | `src/shared/env/server.ts` (or `client.ts`), `.env.example`, [reference](../reference/environment-variables.md), README if user-facing                                          |
| New feature          | Follow [Adding a feature](../guides/adding-a-feature.md); `src/features/notification` is the template                                                                           |
| New shadcn component | `pnpm ui:add <name>`                                                                                                                                                            |
| Dependency update    | Change `package.json`, run `pnpm install`, commit `pnpm-lock.yaml`                                                                                                              |
| Node or pnpm version | Update `package.json` `engines`, `Dockerfile` and `.github/workflows/ci.yaml` together                                                                                          |

A rule worth repeating: ids that identify the current user always come from
`ctx.user.id`, never from an action's input.

## Writing commits and pull requests

- One logical change per pull request.
- Commit messages: an imperative summary line ("Add notification preferences"),
  then a body explaining why if it is not obvious.
- In the PR description answer "what and why" and link the issue.
- Keep unrelated formatting changes out. The formatter runs on staged files, so
  your diff should already be clean.

## Reporting bugs and requesting features

Use the issue templates in `.github/ISSUE_TEMPLATE/`. For security problems do
**not** open a public issue; follow [`SECURITY.md`](../../SECURITY.md).

## Troubleshooting the hook

- **"Branch name ... does not match naming convention"**: rename with
  `git branch -m <type>/<description>`.
- **Hook does not run**: run `pnpm install` (or `pnpm prepare`) to install Husky.
- **`ultracite` modified files after staging**: stage the changes again and
  recommit.
