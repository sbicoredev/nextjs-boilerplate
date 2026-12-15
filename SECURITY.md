# Security policy

## Reporting a vulnerability

Please **don't** open a public issue for a security problem. Report it
privately through GitHub's
["Report a vulnerability"](../../security/advisories/new) form on this
repository, or email the maintainer listed in `package.json`.

Tell us what you found, how to reproduce it and what impact you expect. You'll
get an acknowledgement within a few days.

## What's built in

The "Security" section of the [README](README.md) lists the controls this
template ships with: security headers including a CSP, rate limiting, hardened
cookies, OTP-verified email changes and role-guarded admin actions. It also
names the settings you have to configure for production (`CLIENT_IP_HEADER`,
`TRUSTED_PROXY_HOPS` and `BETTER_AUTH_SECRET`).

For the full list of controls, the CSP upgrade path and a production checklist,
see [docs/operations/security.md](docs/operations/security.md).

## Supported versions

Only the latest commit on `main` gets security fixes.
