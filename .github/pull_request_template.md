## What and why

<!-- What does this change, and why? Link the issue if there is one. -->

## Checklist

- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm deps:check` and `pnpm test` pass
- [ ] New or changed behavior has tests (unit, or e2e for user flows)
- [ ] New env vars are in `src/shared/env/*`, `.env.example`, the README and `docs/reference/environment-variables.md`
- [ ] Docs in `docs/` are updated if behavior, config or commands changed
- [ ] Schema changes include a generated migration (`pnpm db:generate`)
- [ ] No secrets, tokens or personal data in code, logs or fixtures
