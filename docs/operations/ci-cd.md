# CI/CD

The pipeline is `.github/workflows/ci.yaml` (GitHub Actions).

## Triggers

- A push to `main`.
- A push of a tag that matches `v*.*.*`.
- Pull requests that target `main`.

A new run for the same branch or PR cancels the earlier one (`concurrency`). The
default token permission is `contents: read`, and jobs that need more declare it
themselves.

The tool versions are set once at the top: `NODE_VERSION: 26.15.0` and
`PNPM_VERSION: 12.29.0`. Keep them identical to `engines` in `package.json` and
to the Dockerfile.

## Jobs

```mermaid
flowchart LR
    quality --> e2e
    quality --> scan["docker-scan<br/>(app and migrate images)"]
    scan -->|"pushes only"| publish["docker-publish"]
    build
    audit
```

| Job              | Needs         | Runs on       | What it does                                                                                                   |
| ---------------- | ------------- | ------------- | -------------------------------------------------------------------------------------------------------------- |
| `quality`        |               | every trigger | `pnpm install --frozen-lockfile`, typecheck, lint, unit tests                                                  |
| `build`          |               | every trigger | `pnpm build` with `SKIP_ENV_VALIDATION=1`, with a `.next/cache` cache                                          |
| `e2e`            | `quality`     | every trigger | Postgres and Mailpit service containers, migrations, build with real env validation, Playwright, report upload |
| `docker-scan`    | `quality`     | every trigger | Builds the `app` and `migrate` images (matrix) and scans each with Trivy                                       |
| `docker-publish` | `docker-scan` | pushes only   | Pushes both images to GHCR                                                                                     |
| `audit`          |               | every trigger | `pnpm audit --prod --audit-level high`                                                                         |

### e2e environment

The job sets `NODE_ENV=production`, the public URL and name, a throwaway
`BETTER_AUTH_SECRET`, SMTP pointing at Mailpit on `127.0.0.1:1025` with
`SMTP_SERVER_TLS=none`, and `RATE_LIMIT_ENABLED=false` (the suite doesn't use
Redis). The Playwright config starts `pnpm start` itself and waits for
`/api/health`. The HTML report is uploaded as the `playwright-report` artifact and
kept for 7 days.

To reproduce it locally, run `pnpm docker:up && pnpm db:migrate && pnpm build &&
pnpm test:e2e`.

### Docker scan

- Each image is built once with Buildx and the GitHub Actions layer cache, using
  the same build arguments as publishing, so the layers get reused.
- **SARIF step**: runs Trivy (vulnerabilities only, HIGH and CRITICAL, unfixed
  ones ignored) and never fails. It then uploads the report to **Security, Code
  scanning**. The upload is skipped for fork PRs, and on private repositories
  without GitHub Advanced Security it's allowed to fail.
- **Gate step**: runs Trivy again and fails the job on HIGH or CRITICAL
  vulnerabilities **that already have a fix**. Vulnerabilities without a fix
  aren't shown, so a base-image issue you can't patch doesn't block CI.
- To accept a finding, add its CVE id to `.trivyignore` with a reason and a review
  date.
- The scanner action is pinned to a full commit SHA (v0.36.0, an immutable
  release), because its tags were force-pushed to malicious code in March 2026.
  Verify a new SHA yourself before you update it (for example with
  `git ls-remote https://github.com/aquasecurity/trivy-action <tag>`), and never
  point it at a moving tag. This job holds **no registry credentials**.
- The other third-party actions are pinned by major version, except
  `pnpm/action-setup`, which is pinned by SHA.

### Publishing

`docker-publish` runs only after the scan passes, and only on pushes (never on
pull requests). It logs in to GHCR with `GITHUB_TOKEN` and needs
`packages: write`.

| Event          | Tags                          |
| -------------- | ----------------------------- |
| push to `main` | `latest`, `sha-<short>`       |
| tag `v1.2.3`   | `1.2.3`, `1.2`, `sha-<short>` |

The images are `ghcr.io/<owner>/<repo>` (the app, target `runner`) and
`ghcr.io/<owner>/<repo>-migrate` (the migrator, target `migrator`). The image name
is lowercased automatically.

Set the repository **variables** `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_APP_NAME`
(Settings, Secrets and variables, Actions, Variables). They're build arguments.
Without them, `http://localhost:3000` and `Acme` get baked into the published
image.

## Dependabot

`.github/dependabot.yml` checks weekly for npm (minor and patch updates grouped
into one PR, with up to 10 open), GitHub Actions, Docker and docker-compose.

## Local equivalents

| CI step     | Locally                                |
| ----------- | -------------------------------------- |
| typecheck   | `pnpm typecheck`                       |
| lint        | `pnpm lint`                            |
| unit tests  | `pnpm test`                            |
| build       | `SKIP_ENV_VALIDATION=1 pnpm build`     |
| integration | `pnpm test:integration`                |
| e2e         | `pnpm test:e2e`                        |
| audit       | `pnpm audit --prod --audit-level high` |
| image build | `pnpm docker:build`                    |

## Changing the pipeline

- Update the Node and pnpm versions in the workflow, the `Dockerfile` and
  `package.json` together.
- Pin new third-party actions to a commit SHA when they run with elevated
  permissions or touch credentials.
- Keep scanning and publishing in separate jobs, so scanner code never sees
  registry credentials.
- Be deliberate when you add a job to a `needs` chain. `e2e` and `docker-scan`
  wait on `quality`, so a type error fails fast.
