# Testing

There are three layers: fast unit tests with Vitest, integration tests that run
against a real Postgres, and browser end-to-end tests with Playwright.

```bash
pnpm test              # Vitest, single run
pnpm test:watch        # Vitest, watch mode
pnpm test:coverage     # Vitest with a v8 coverage report (text, lcov, html)
pnpm test:integration  # Vitest against a real Postgres (needs `pnpm db:migrate`)
pnpm test:e2e          # Playwright
```

## Integration tests (Vitest + Postgres)

Files named `*.integration.test.ts` run only with `pnpm test:integration`
(`vitest.integration.config.mts`); the normal `pnpm test` skips them, so it stays
database-free. They run in Node (no jsdom), with **real env validation**, so the
whole `.env` must be set, as in the CI e2e job, and the schema migrated:

```bash
pnpm docker:up && pnpm db:migrate
pnpm test:integration
```

Use them for what a mock can't prove: that a Drizzle relation resolves to the right
table, that a query is scoped to its user, that `ON DELETE CASCADE` fires, that an
upsert updates instead of inserting. Current coverage:

- `src/server/db/relations.integration.test.ts`: `user.sessions`, `session.user`
  and the cascade. (`relations.ts` once mapped `sessions` to the _users_ table, and
  was never wired into `db`; only a real query shows that.)
- `src/features/notification/server/notification-service.integration.test.ts`: create
  and list order, unread counts, per-user isolation, delete, preference upserts.

Rules of thumb: create the rows you need with unique ids (the database is shared,
and files run one at a time), delete them in `afterAll`, and call `client.end()` so
the process exits.

## Unit tests (Vitest)

The configuration is in `vitest.config.mts`.

- The environment is `jsdom` with globals enabled. The setup file,
  `vitest.setup.ts`, registers the `@testing-library/jest-dom` matchers and runs
  Testing Library's `cleanup` after each test.
- Test files sit next to the code, as `*.test.ts` or `*.test.tsx`.
- Path aliases mirror `tsconfig.json`. **If you add an alias to one, add it to
  the other.** Vitest doesn't read tsconfig paths.
- `server-only` is aliased to `vitest.server-only.ts`, so you can import server
  modules in tests.
- The placeholder environment is `SKIP_ENV_VALIDATION=1`, `NEXT_PUBLIC_APP_URL`
  and `NEXT_PUBLIC_APP_NAME`. Validation is skipped, so schema defaults don't
  apply. Pass any value a test needs explicitly.
- `e2e/` is excluded. Without that, Vitest's default `*.spec.ts` pattern would
  pick up the Playwright specs.
- Coverage includes `src/**/*.{ts,tsx}`. It leaves out type declarations, the
  shadcn primitives (`src/shared/components/ui`), `src/shared/env`,
  `src/proxy.ts` and `src/instrumentation.ts`.
- `pnpm test:coverage` fails when coverage drops below `coverage.thresholds`.
  Raise the thresholds as you add tests.
- Files that need Node instead of a DOM start with
  `// @vitest-environment node`.

### What is tested today

| Area                  | Files                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Authorization         | `src/features/action-authorization.test.ts`                                                                                                |
| Auth HTTP surface     | `src/server/auth/http-surface.test.ts`, `src/app/api/auth/[...all]/route.test.ts`                                                          |
| Sessions              | `src/server/auth/get-current-session.test.ts`, `src/features/settings/server/session-service.test.ts`                                      |
| Uploads               | `src/server/storage/*.test.ts`, `src/features/settings/server/avatar-service.test.ts`, `src/app/api/avatars/[userId]/[file]/route.test.ts` |
| Validation schemas    | `schemas.test.ts` in `auth`, `notification` and `settings`, `src/shared/lib/validators/common.test.ts`                                     |
| Rate limiting         | `src/server/rate-limit/*.test.ts`, `src/server/actions/middleware/rate-limit.test.ts`                                                      |
| Client IP resolution  | `src/server/resolve-client-ip.test.ts`, `src/server/get-ip.test.ts`                                                                        |
| Open-redirect defense | `src/shared/utils/safe-redirect.test.ts`                                                                                                   |
| Utilities             | `string`, `form` and `action-result` in `src/shared/utils/`                                                                                |
| Theme                 | `src/features/theme/preference.test.ts`, `src/shared/lib/theme-mode.test.ts`, `src/shared/contexts/theme-context.test.tsx`                 |
| Navigation            | `visible-nav.test.ts` (admin links)                                                                                                        |
| Form behavior         | `signin-form.test.tsx`, `signup-form.test.tsx`, `verify-email-form.test.tsx`, `password-update-form.test.tsx`, `email-settings.test.tsx`   |
| Mutation feedback     | `src/features/settings/hooks/mutation-feedback.test.tsx` (no success toast on a failed action)                                             |
| Proxy                 | `src/proxy.test.ts` (matcher), `src/server/route-matching.test.ts`                                                                         |
| Metadata routes       | `src/app/metadata-routes.test.ts` (sitemap, robots, manifest)                                                                              |
| Repository rules      | `scripts/dependency-rules.test.ts`, `scripts/husky-branch-regex.test.ts`                                                                   |

### Patterns

**Schemas.** Test valid input, the failure message for each rule, and that fields
which must never be accepted (such as `userId`) really are rejected. See
`src/features/notification/schemas.test.ts`.

### Forms

**Mock at the Server Action boundary**, not `fetch`. Replace the feature's action
module with `vi.mock("../actions/x-action", () => ({ xAction: vi.fn() }))`, render
the real component with the real hook inside `renderWithQuery`
(`src/shared/test/render-with-query.tsx`), and type with `@testing-library/user-event`.

```tsx
vi.mock("../actions/auth-action", () => ({ signInWithPasswordAction: vi.fn() }));

renderWithQuery(<SignInForm />);
await user.type(screen.getByLabelText("Email"), "ada@example.com");
await user.click(screen.getByRole("button", { name: "Sign in" }));
await waitFor(() => expect(action).toHaveBeenCalledWith({ ... }));
```

What to assert: schema errors appear and the action is **not** called, a
`validationErrors` result lands on the right field, a `serverError` shows the alert
(and no success toast), the success side effect happens, and the button is disabled
while pending.

Two gotchas:

- `required` and `type="email"` make the browser block the submit, so use
  `fireEvent.submit(getForm(container))` when you want to test schema errors.
- Server Actions that return a failure still resolve the mutation, so always assert
  that a failed result does **not** trigger the success path.

Test `TextField` and `OtpField` once, in their own files, and test each form for its
own behavior rather than re-testing every field.

**Modules with side effects.** Mock the collaborators with `vi.mock`, then import
the module under test dynamically so the mock applies:

```ts
const reportError = vi.fn();
vi.mock("~/lib/error-reporter", () => ({ reportError }));

const { checkRateLimit } = await import("./check");
```

**Pure logic first.** `resolve-client-ip.ts` imports nothing from Next.js or the
environment, which is exactly why it can be tested without mocks. Pull logic out
into pure functions whenever you can.

**Authorization.** `src/features/action-authorization.test.ts` runs every Server
Action against anonymous and non-admin callers, with the services mocked, and
checks that no service is called. It also fails when an action is missing from its
lists, so add each new action there.

**What unit tests don't cover.** Repositories need a database and the proxy needs
a server. Cover them with integration or e2e tests.

## End-to-end tests (Playwright)

The configuration is in `playwright.config.ts`, and the specs live in `e2e/`.

What you need first:

```bash
pnpm docker:up        # Postgres, Mailpit and S3 storage
pnpm db:migrate
pnpm build            # the config starts `pnpm start`, which serves the build
pnpm test:e2e
```

How it behaves:

- It starts `pnpm start` and waits for `/api/health`. Outside CI, it reuses a
  server that's already listening on the base URL (for example `pnpm dev`).
- Set `E2E_BASE_URL` to test an instance that's already deployed. No server is
  started in that case.
- It runs in Chromium only by default. The other browsers are commented out in
  the config.
- Each test gets 50 s. In CI there are two retries and one worker, a trace is
  kept on the first retry, and the HTML report goes to `playwright-report/`.
- `MAILPIT_URL` (default `http://localhost:8025`) tells the OTP helper where to
  read mail.

Install the browser once with `pnpm exec playwright install chromium`.

### Existing specs

| Spec                 | Covers                                                                                                                                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `e2e/smoke.spec.ts`  | health endpoint, anonymous redirect with the full `callback-url`, admin page protection, custom 404 with `<html lang>`, security headers (and that the proxy does not echo `Cookie`), sitemap URLs resolve, robots rules |
| `e2e/auth.spec.ts`   | sign up, verify email through the Mailpit OTP, sign in, sign out, forgot password, reset password                                                                                                                        |
| `e2e/avatar.spec.ts` | upload a picture, check the app serves it after a reload, remove it                                                                                                                                                      |

`e2e/helpers/mailpit.ts` exports `getLatestOtpFor(email)`. It polls Mailpit's API
and pulls the six-digit code out of the plain-text body. It only works with
Mailpit, not with a real SMTP provider.

### Writing an e2e test

- Use unique data (`e2e-${Date.now()}@example.com`).
- Prefer stable selectors (`input[name="email"]`, `data-slot`, roles) over text
  that someone might reword.
- Wait for state with `expect(...).toHaveURL` or visibility assertions, not fixed
  sleeps.
- Rate limiting is off in CI (`RATE_LIMIT_ENABLED=false`) because the e2e suite
  doesn't exercise it. If you want to test the limits, run Redis and turn it on
  for that spec.

## Continuous integration

CI runs typecheck, lint, `deps:check` and unit tests with coverage in the
`quality` job. The `e2e` job runs the integration tests and Playwright against
Postgres, Mailpit and S3 service containers. See
[CI/CD](../operations/ci-cd.md).

## Before you push

```bash
pnpm typecheck && pnpm lint && pnpm test
```

Run `pnpm test:e2e` too when you've touched auth, routing, the proxy or headers.

`e2e/dashboard.spec.ts` and `e2e/forms.spec.ts` guard specific past bugs in a real
browser: the notification settings link, a corrupted theme cookie, the "system"
theme following the OS, and a failed password change not toasting success. Each
was checked to fail against the code before the fix. When a test asserts "does not
crash", assert on the real page (a heading), not just the status code: Next's error
page is also a 200 with `<html lang>`.
`e2e/helpers/auth.ts` has `signUpAndSignIn(page)` for tests that need a session.
