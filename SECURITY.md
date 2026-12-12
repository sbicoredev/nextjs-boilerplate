# Security policy

## Reporting a vulnerability

Please **do not** open a public issue for security problems. Report them
privately through GitHub's
["Report a vulnerability"](../../security/advisories/new) form on this
repository, or email the maintainer listed in `package.json`.

Include what you found, how to reproduce it, and the impact you expect. You
will get an acknowledgement within a few days.

## What is built in

See the "Security" section of the [README](README.md) for the controls this
template ships with (security headers incl. CSP, rate limiting, hardened
cookies, OTP-verified email changes, role-guarded admin actions) and the
settings you must configure for production (`CLIENT_IP_HEADER`,
`TRUSTED_PROXY_HOPS`, `BETTER_AUTH_SECRET`).

For the full list of controls, the CSP upgrade path and a production checklist, see
[docs/operations/security.md](docs/operations/security.md).

## Supported versions

Only the latest commit on `main` receives security fixes.
