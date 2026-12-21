# Documentation

Docs for the Next.js boilerplate, a starter built on better-auth, Drizzle ORM,
next-safe-action, Tailwind CSS 4 and shadcn/ui.

Every page is plain Markdown, so it renders on GitHub and in any editor. Paths
like `src/server/actions/client.ts` are relative to the repository root.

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
  seeding and troubleshooting.
- [Project structure](getting-started/project-structure.md): what lives where,
  and the rules that keep it tidy.
- [Customizing the template](getting-started/customizing.md): the placeholder
  content to replace before you ship, and the demo content you can delete.

## Architecture and concepts

- [Overview](architecture/overview.md): the request lifecycle and the layers.
- [Authentication](architecture/authentication.md): sign-up, OTP verification,
  sign-in, password reset, sessions and OAuth.
- [Authorization](architecture/authorization.md): roles, guards, and where each
  check happens.
- [Server actions](architecture/server-actions.md): the action client hierarchy,
  error handling and logging.
- [Rate limiting](architecture/rate-limiting.md): the three layers, the fail mode
  and how the client IP is found.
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
- [Forms](guides/forms.md): `useAppForm`, the shared fields and the recipe for a new form.
- [Theming](guides/theming.md)
- [Testing](guides/testing.md): Vitest and Playwright.

## Reference

- [Environment variables](reference/environment-variables.md)
- [Scripts](reference/scripts.md)
- [Makefile](reference/makefile.md): shortcuts and multi-step workflows
- [Routes and endpoints](reference/routes.md)
- [Server actions catalog](reference/server-actions.md)
- [Database schema](reference/database-schema.md)
- [Configuration files](reference/configuration-files.md)

## Operations

- [Deployment](operations/deployment.md): production setup, proxies and
  migrations.
- [Docker](operations/docker.md): images, compose and build args.
- [CI/CD](operations/ci-cd.md): the pipeline, image scanning and publishing.
- [Security](operations/security.md): built-in controls, the CSP and the
  production checklist.
- [Observability](operations/observability.md): logging, error reporting and
  health checks.

## Contributing

- [Development workflow](contributing/development-workflow.md): branches,
  checks, commits and pull requests.
- [Code conventions](contributing/code-conventions.md): the rules the codebase
  follows, and why.
- [Writing docs](contributing/writing-docs.md): how to keep this folder
  accurate.

## Related files in the repository root

- [`README.md`](../README.md): a short overview and quick start.
- [`CONTRIBUTING.md`](../CONTRIBUTING.md): the contributor summary.
- [`SECURITY.md`](../SECURITY.md): how to report a vulnerability.
