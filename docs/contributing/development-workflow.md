# Development workflow

How to propose a change to this repository. The short version is in
[`CONTRIBUTING.md`](../../CONTRIBUTING.md), and this page has the details.

## Setup

Follow [Installation](../getting-started/installation.md). The short version:

```bash
cp .env.example .env
pnpm docker:up
pnpm install
pnpm db:migrate
pnpm dev
```

You need Node >= 26.15 and pnpm >= 12.29. `pnpm install` also installs the Husky
hooks (through the `prepare` script).

## Branch names

`.husky/pre-commit` enforces them and rejects the commit if the name doesn't
match.

The format is `<type>/<description>`.

- The type is one of `feature`, `hotfix`, `bugfix`, `refactor`, `test`, `chore`
  or `docs`.
- The description starts with a letter and can contain letters, numbers and
  hyphens.
- `main` is allowed too.

```
feature/user-avatars
bugfix/fix-login-error
docs/add-deployment-guide
chore/update-docker-compose
```

These are rejected: `feature/Add_avatars` (underscore), `feature/123-avatars`
(starts with a digit), `fix/login` (unknown type) and `my-branch` (no type).

## What runs on commit

`lint-staged` runs `ultracite fix` on staged files with these extensions: `js`,
`jsx`, `ts`, `tsx`, `json`, `jsonc`, `css`, `scss`, `md` and `mdx`. It applies
the fixes to the staged files automatically. Commits aren't type-checked or
tested locally, so run the checks below yourself.

## Before opening a pull request

```bash
pnpm typecheck && pnpm lint && pnpm deps:check && pnpm test
pnpm test:integration # when you touched the database layer or a service
pnpm test:e2e        # when you touched auth, routing, the proxy or headers
```

`pnpm test:e2e` needs `pnpm build`, Postgres, Mailpit and S3 storage running. CI runs the same
checks, plus a build, Docker image scans and a dependency audit. See
[CI/CD](../operations/ci-cd.md).

### Checklist (from the PR template)

- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm deps:check` and `pnpm test` pass
- [ ] New or changed behavior has tests (unit, or e2e for user flows)
- [ ] New environment variables are in `src/shared/env/*`, `.env.example` and the
      documentation
- [ ] Schema changes include a generated migration (`pnpm db:generate`)
- [ ] No secrets, tokens or personal data in code, logs or fixtures

Add one more item to that list: update the documentation whenever behavior,
configuration or commands change. See [Writing docs](writing-docs.md).

## Common changes

| Change               | What to do                                                                                                                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema               | Edit the feature's `server/db-schema.ts`, run `pnpm db:generate` and commit the new folder in `migrations/`. See [Database and migrations](../guides/database-and-migrations.md) |
| Environment variable | `src/shared/env/server.ts` (or `client.ts`), `.env.example`, [reference](../reference/environment-variables.md), and the README if users see it                                  |
| New feature          | Follow [Adding a feature](../guides/adding-a-feature.md). `src/features/notification` is the template                                                                            |
| New shadcn component | `pnpm ui:add <name>`                                                                                                                                                             |
| Dependency update    | Change `package.json`, run `pnpm install` and commit `pnpm-lock.yaml`                                                                                                            |
| Node or pnpm version | Update `package.json` `engines`, `Dockerfile` and `.github/workflows/ci.yaml` together                                                                                           |

One rule is worth repeating: ids that identify the current user always come from
`ctx.user.id`, never from an action's input.

## Writing commits and pull requests

- Keep each pull request to one logical change.
- Start a commit message with an imperative summary line ("Add notification
  preferences"). Add a body that explains why if the reason isn't obvious.
- In the PR description, answer "what and why" and link the issue.
- Keep unrelated formatting changes out. The formatter runs on staged files, so
  your diff should already be clean.

## Reporting bugs and requesting features

Use the issue templates in `.github/ISSUE_TEMPLATE/`. For security problems, don't
open a public issue. Follow [`SECURITY.md`](../../SECURITY.md) instead.

## Troubleshooting the hook

- **"Branch name ... does not match naming convention"**: rename the branch with
  `git branch -m <type>/<description>`.
- **The hook doesn't run**: run `pnpm install` (or `pnpm prepare`) to install
  Husky.
- **`ultracite` changed files after you staged them**: stage the changes again
  and commit again.
