# Testing

Two layers: fast unit tests with Vitest, and browser end-to-end tests with
Playwright.

```bash
pnpm test              # Vitest, single run
pnpm test:watch        # Vitest, watch mode
pnpm test:coverage     # Vitest with a v8 coverage report (text, lcov, html)
pnpm test:e2e          # Playwright
```

## Unit tests (Vitest)

Configuration: `vitest.config.mts`.

- Environment `jsdom`, globals enabled, setup file `vitest.setup.ts` (registers
  the `@testing-library/jest-dom` matchers and runs Testing Library `cleanup`
  after each test).
- Test files sit next to the code: `*.test.ts` or `*.test.tsx`.
- Path aliases mirror `tsconfig.json`. **If you add an alias to one, add it to
  the other.** Vitest does not read tsconfig paths.
- `server-only` is aliased to `vitest.server-only.ts`, so server modules can be
  imported in tests.
- Placeholder environment: `SKIP_ENV_VALIDATION=1`, `NEXT_PUBLIC_APP_URL` and
  `NEXT_PUBLIC_APP_NAME`. Validation is skipped, so schema defaults do not apply.
  Pass the values a test needs explicitly.
- `e2e/` is excluded, because Playwright specs would otherwise match Vitest's
  default `*.spec.ts` glob.
- Coverage includes `src/**/*.{ts,tsx}` and excludes type declarations, the
  shadcn primitives (`src/shared/components/ui`), `src/shared/env`, `src/proxy.ts`
  and `src/instrumentation.ts`.

### What is tested today

| Area                  | Files                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Validation schemas    | `src/features/auth/schemas.test.ts`, `src/features/notification/schemas.test.ts`, `src/features/settings/schemas/profile-schema.test.ts`, `src/shared/lib/validators/common.test.ts` |
| Rate limiting         | `src/server/rate-limit/check.test.ts`, `better-auth-storage.test.ts`                                                                                                                 |
| Client IP resolution  | `src/server/resolve-client-ip.test.ts`                                                                                                                                               |
| Open-redirect defence | `src/shared/utils/safe-redirect.test.ts`                                                                                                                                             |
| Utilities             | `debounce`, `throttle`, `string` tests                                                                                                                                               |
| Metadata routes       | `src/app/metadata-routes.test.ts` (sitemap, robots, manifest)                                                                                                                        |

### Patterns

**Schemas.** Test valid input, each rule's failure message, and the absence of
fields that must never be accepted (such as `userId`). See
`src/features/notification/schemas.test.ts`.

**Modules with side effects.** Mock collaborators with `vi.mock`, then import
the module under test dynamically so the mock applies:

```ts
const reportError = vi.fn();
vi.mock("~/lib/error-reporter", () => ({ reportError }));

const { checkRateLimit } = await import("./check");
```

**Pure logic first.** `resolve-client-ip.ts` has no Next.js or environment
imports precisely so it can be tested without mocks. Prefer extracting logic into
pure functions.

**Not covered by unit tests.** Server actions, repositories (they need a
database) and the proxy. Cover them through e2e tests, or add integration tests
against the compose Postgres.

## End-to-end tests (Playwright)

Configuration: `playwright.config.ts`. Specs live in `e2e/`.

Prerequisites:

```bash
pnpm docker:up        # Postgres and Mailpit
pnpm db:migrate
pnpm build            # the config starts `pnpm start`, which serves the build
pnpm test:e2e
```

Behaviour:

- Starts `pnpm start` and waits for `/api/health`. Outside CI it reuses a server
  already listening on the base URL (for example `pnpm dev`).
- Set `E2E_BASE_URL` to test an already-deployed instance; no server is started.
- Chromium only by default (extra browsers are commented in the config).
- 50 s per-test timeout; in CI two retries and one worker; trace on first retry;
  HTML report in `playwright-report/`.
- `MAILPIT_URL` (default `http://localhost:8025`) tells the OTP helper where to
  read mail.

Install the browser once with `pnpm exec playwright install chromium`.

### Existing specs

| Spec                | Covers                                                                                                                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `e2e/smoke.spec.ts` | health endpoint, anonymous redirect with the full `callback-url`, admin page protection, custom 404 with `<html lang>`, security headers (and that the proxy does not echo `Cookie`), sitemap URLs resolve, robots rules |
| `e2e/auth.spec.ts`  | sign up, verify email through the Mailpit OTP, sign in, sign out, forgot password, reset password                                                                                                                        |

`e2e/helpers/mailpit.ts` exposes `getLatestOtpFor(email)`. It polls Mailpit's API
and extracts the six-digit code from the plain-text body. It only works against
Mailpit, not a real SMTP provider.

### Writing an e2e test

- Use unique data (`e2e-${Date.now()}@example.com`).
- Prefer stable selectors (`input[name="email"]`, `data-slot`, roles) over text
  that may be reworded.
- Wait for state with `expect(...).toHaveURL` or visibility assertions rather
  than fixed sleeps.
- Rate limiting is disabled in CI (`RATE_LIMIT_ENABLED=false`) because e2e does
  not exercise it. If you test limits, run Redis and enable it for that spec.

## Continuous integration

CI runs typecheck, lint and unit tests in the `quality` job, and Playwright in
the `e2e` job against Postgres and Mailpit service containers. See
[CI/CD](../operations/ci-cd.md).

## Before you push

```bash
pnpm typecheck && pnpm lint && pnpm test
```

Run `pnpm test:e2e` too when you touch auth, routing, the proxy or headers.
