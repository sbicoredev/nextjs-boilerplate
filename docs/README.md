# Documentation

Documentation for the Next.js boilerplate: a production-minded starter with
better-auth, Drizzle ORM, next-safe-action, Tailwind CSS 4 and shadcn/ui.

All pages are plain Markdown, so they render on GitHub and in any editor. Paths
such as `src/server/actions/client.ts` are relative to the repository root.

## Where to start

| You are...                                | Start here                                                                                                                                         |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| New and want it running in five minutes   | [Installation](getting-started/installation.md)                                                                                                    |
| Building a product on top of the template | [Project structure](getting-started/project-structure.md), then [Adding a feature](guides/adding-a-feature.md)                                     |
| Deploying it                              | [Deployment](operations/deployment.md), [Docker](operations/docker.md) and the [production checklist](operations/security.md#production-checklist) |
| Sending a pull request                    | [Development workflow](contributing/development-workflow.md)                                                                                       |
| Looking up a variable, script or table    | [Reference](#reference)                                                                                                                            |

## Getting started

- [Installation](getting-started/installation.md): prerequisites, quick start,
  seeding, troubleshooting.
- [Project structure](getting-started/project-structure.md): what lives where
  and the rules that keep it tidy.

## Architecture and concepts

- [Overview](architecture/overview.md): the request lifecycle and the layers.
- [Authentication](architecture/authentication.md): sign-up, OTP verification,
  sign-in, password reset, sessions, OAuth.
- [Authorization](architecture/authorization.md): roles, guards and where each
  check happens.
- [Server actions](architecture/server-actions.md): the action client hierarchy,
  error handling and logging.
- [Rate limiting](architecture/rate-limiting.md): the three layers, fail mode
  and client IP resolution.
- [Data layer](architecture/data-layer.md): Drizzle, schemas, migrations and the
  repository/service split.
- [Frontend](architecture/frontend.md): layouts, rendering strategy, data
  fetching, state and theming.

## Guides

- [Adding a feature](guides/adding-a-feature.md): the notification feature as a
  worked template.
- [Database and migrations](guides/database-and-migrations.md)
- [OAuth providers](guides/oauth-providers.md)
- [Email](guides/email.md): SMTP, TLS modes and new templates.
- [Roles and permissions](guides/roles-and-permissions.md)
- [Theming](guides/theming.md)
- [Testing](guides/testing.md): Vitest and Playwright.

## Reference

- [Environment variables](reference/environment-variables.md)
- [Scripts](reference/scripts.md)
- [Makefile](reference/makefile.md): shortcuts and multi-step workflows
- [Routes and endpoints](reference/routes.md)
- [Server actions catalogue](reference/server-actions.md)
- [Database schema](reference/database-schema.md)
- [Configuration files](reference/configuration-files.md)

## Operations

- [Deployment](operations/deployment.md): production setup, proxies, migrations.
- [Docker](operations/docker.md): images, compose and build args.
- [CI/CD](operations/ci-cd.md): the pipeline, image scanning and publishing.
- [Security](operations/security.md): built-in controls, CSP and the production
  checklist.
- [Observability](operations/observability.md): logging, error reporting and
  health checks.

## Contributing

- [Development workflow](contributing/development-workflow.md): branches,
  checks, commits and pull requests.
- [Code conventions](contributing/code-conventions.md): the rules the codebase
  follows and why.
- [Writing docs](contributing/writing-docs.md): how to keep this folder
  accurate.

## Related files in the repository root

- [`README.md`](../README.md): short overview and quick start.
- [`CONTRIBUTING.md`](../CONTRIBUTING.md): contributor summary.
- [`SECURITY.md`](../SECURITY.md): how to report a vulnerability.
