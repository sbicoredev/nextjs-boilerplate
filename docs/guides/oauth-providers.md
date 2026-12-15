# OAuth providers

Google and GitHub sign-in are built in. A provider switches on as soon as both
its client id and secret are set, and there's no separate flag.

## Enable a provider

1. Create an OAuth app in the provider's console.
2. Register this redirect (callback) URL, where `BETTER_AUTH_URL` is your public
   base URL:

   | Provider | Redirect URL                                  |
   | -------- | --------------------------------------------- |
   | Google   | `${BETTER_AUTH_URL}/api/auth/callback/google` |
   | GitHub   | `${BETTER_AUTH_URL}/api/auth/callback/github` |

   Locally, that's `http://localhost:3000/api/auth/callback/google` and
   `http://localhost:3000/api/auth/callback/github`.
3. Set the variables in `.env`:

   ```bash
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GITHUB_CLIENT_ID=...
   GITHUB_CLIENT_SECRET=...
   ```

4. Restart the server. You don't need to rebuild, because the sign-in and
   sign-up pages read the configured providers on each request.

If you set only half of a pair (an id without a secret, or the other way around),
the app stops at boot with `GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together.`

## How it works

- `src/configs/auth-config.ts` builds `socialProviders` for better-auth and an
  `enabledOAuthProviders` list for the UI. Google uses
  `prompt: "select_account"`.
- `SocialSignIn` (`src/features/auth/components/social-sign-in.tsx`) renders one
  button for each enabled provider, or nothing when none are configured.
- Clicking a button calls `authClient.signIn.social({ provider, callbackURL })`.
  The callback URL is the `callback-url` query parameter, checked with
  `getSafeRedirectPath`, and it falls back to `/`.
- better-auth stores the link in the `accounts` table (`provider_id` and the
  tokens). A user created through OAuth has no password, so deleting that
  account needs a fresh session instead of a password.

## Production notes

- The redirect URL has to use your real public origin, over HTTPS.
- `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` are both trusted origins. If you
  serve the app from a custom domain, set both to match (the second one at build
  time).
- Rate limiting covers `/api/auth/*` through better-auth's limiter, and that
  includes the callback endpoints.
- Profile pictures from Google and GitHub are arbitrary `https:` URLs. That's why
  the CSP `img-src` already allows `https:`.

## Adding another provider

1. Add the id to `OAUTH_PROVIDERS` in `src/shared/constants/auth.ts`.
2. Add `<PROVIDER>_CLIENT_ID` and `_SECRET` to `src/shared/env/server.ts`, and to
   the "set together" check at the bottom of that file.
3. Add the provider to `authConfig` (`socialProviders` and
   `enabledOAuthProviders`) in `src/configs/auth-config.ts`. better-auth's
   documentation lists the option names for each provider.
4. Add a label and an icon to the `PROVIDERS` map in `social-sign-in.tsx`.
5. Document the redirect URL here, in `.env.example` and in the
   [environment reference](../reference/environment-variables.md).
