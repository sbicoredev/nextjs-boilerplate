#!/usr/bin/env bash
set -euo pipefail

# `next start` does not work with `output: "standalone"` (next.config.ts) —
# it prints a warning and serves nothing. The standalone build needs
# public/ and .next/static copied alongside server.js, the same assembly
# the Dockerfile does in its runner stage. This script does that assembly
# for local/CI use so `pnpm start` behaves the way `next start` normally
# would, without duplicating the standalone output on every `next build`.
#
# Safe to run repeatedly: the targets are removed first, otherwise a second
# `cp -r public .next/standalone/public` nests the copy as public/public.
rm -rf .next/standalone/public .next/standalone/.next/static
mkdir -p .next/standalone/.next
cp -r public .next/standalone/public
cp -r .next/static .next/standalone/.next/static

# `next build` doesn't load .env files into the standalone server; make sure
# a local `.env` is honoured the same way `next dev` does.
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

exec node .next/standalone/server.js
