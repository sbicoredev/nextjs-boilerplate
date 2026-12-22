# Code conventions

The rules this codebase follows, and the reasons behind them. TypeScript and
Biome enforce most of them, and code review catches the rest.

## Tooling

- **Formatter and linter**: Biome through [Ultracite](https://www.ultracite.ai).
  `pnpm lint` checks and `pnpm lint:fix` repairs. The style is 2 spaces, 80
  columns and LF line endings.
- **TypeScript**: strict mode plus `noUncheckedIndexedAccess`,
  `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns` and more. Treat the
  type checker as a reviewer. See
  [Configuration files](../reference/configuration-files.md#typescript-tsconfigjson).
- **Imports are ordered automatically**: Node and URL imports first, then
  packages, then `~/` aliases, then relative paths, with a blank line between the
  groups.

## Structure

- **Feature folders** live under `src/features` and share one internal layout.
  See [Project structure](../getting-started/project-structure.md).
- **Thin routes.** `src/app` holds routing, metadata and guards. Logic goes in
  services and hooks.
- **Barrels are the public API of a feature.** `index.ts` is client-safe and
  `server.ts` is server-only. Don't add barrels anywhere else.
- **Forms use the shared field components.** `TextField` and `OtpField` for fields,
  `applyActionErrors` and `submitForm` for the plumbing. See [Forms](../guides/forms.md).
- **Use path aliases** instead of long relative paths across folders.

## Dependency rules

`pnpm deps:check` runs [rev-dep](https://rev-dep.com) with
`.rev-dep.config.jsonc`, locally and in CI. It checks the files that imports
resolve to, so relative paths can't get around it.

| Rule                | What it means                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| Layers              | `app -> features -> server -> shared`. `shared/` imports nothing above it, except `configs/site-config.ts`      |
| Public API          | Code outside a feature imports only its `index.ts`, `server.ts` or `server/db-schema.ts`                        |
| Composition points  | Inside `server/`, only `auth/better-auth.ts` and `db/schema.ts` import features                                 |
| Client-safe barrels | Nothing server-only is reachable from a feature's `index.ts` (Server Actions excepted)                          |
| Configs             | `src/configs` imports only other configs and `shared/env`, `constants` and `domain`                             |
| Hygiene             | No cycles, orphan files, unused exports, unused or missing dependencies, or dev dependencies in production code |

Each feature has its own `moduleBoundaries` entry. **Add one for every new
feature**: rev-dep has no "every other feature" glob, and
`scripts/dependency-rules.test.ts` fails without it. Its globs have no negation
either, and `!(...)` silently matches nothing, so check that a new rule catches a
planted violation. The shadcn kit (`src/shared/components/ui`) is exempt from the
unused-code checks, so it can stay complete.

## Server code

1. Start modules that must not reach the browser with `import "server-only"`.
2. The user's id comes from `ctx.user.id`. Don't put `userId` in input schemas.
3. Repositories take the owner id as a parameter and use it in every `WHERE`.
4. Validate all action input with Zod, and put the schemas in `schemas.ts`.
5. Throw `ActionError` for expected failures, with a message that's safe to show.
   Let everything else bubble up, so it gets reported and hidden behind the
   generic message.
6. Every action has `.metadata({ actionName })`.
7. Don't log secrets, inputs, OTPs or personal data. Log structured JSON.
8. Read configuration from `serverEnv` / `clientEnv`, not from `process.env`.
   Pass `getAuthHeaders()` to every `auth.api.*` call.
9. Validate any redirect target that comes from the user with
   `getSafeRedirectPath`.
10. Don't make security decisions in `proxy.ts`. It's an optimization and a
    redirect. The real checks belong in the guards and the action client.

Code that runs at import time can't rely on environment schema defaults, because
builds run with `SKIP_ENV_VALIDATION=1`. Create such objects lazily, the way
`src/server/rate-limit/policies.ts` does.

## Client code

- Fetch and mutate with TanStack Query hooks that call actions. Turn
  `serverError` into a thrown `Error` so the global toast fires.
- Use `meta: { skipGlobalHandler: true }` for background polling that shouldn't
  show a toast.
- Only read request-scoped state (cookies, headers) in route-group layouts that
  already need it. The root layout stays free of `cookies()` and `headers()`.
- Use logical Tailwind utilities (`ms-*`, `me-*`, `ps-*`) so RTL works.
- Biome's Tailwind rule sorts class names. Use `cn()` to merge them.
- The shadcn components in `src/shared/components/ui` are generated. Customize
  them sparingly, and mention it in the PR when you do.

## Tests

- Put unit tests next to the code, named `*.test.ts(x)`.
- Pull logic out into pure functions so it can be tested without mocks.
- Use stable selectors in e2e tests. See [Testing](../guides/testing.md).

## Comments

Comments explain **why**, not what. The codebase has long comments on security
and rendering decisions: why the CSP is static, why the proxy isn't a security
gate, why the limiters are lazy. Keep that habit, and update the comment when the
reason changes.

## Naming

| Thing            | Convention                                                                   |
| ---------------- | ---------------------------------------------------------------------------- |
| Files            | kebab-case: `notification-service.ts`, `user-menu.tsx`                       |
| React components | PascalCase                                                                   |
| Hooks            | `use-xyz.ts` exporting `useXyz`                                              |
| Server actions   | `xyzAction`, in `actions/<feature>-action.ts`                                |
| Zod schemas      | `xyzSchema`, with `type XyzInput = z.infer<...>`                             |
| Constants        | `UPPER_SNAKE_CASE` for sets of values (`ROLES`)                              |
| Database         | snake_case columns, plural table names                                       |
| Branches         | `<type>/<description>`, see [workflow](development-workflow.md#branch-names) |

## Biome suppressions

When you knowingly break a rule, write `// biome-ignore <rule>: <reason>` and
give a real reason, not "explain". Fixing the code is usually better.
