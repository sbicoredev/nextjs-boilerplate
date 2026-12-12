# OAuth providers

Google and GitHub sign-in are built in. A provider turns on by itself when both
its client id and secret are set; there is no separate flag.

## Enable a provider

1. Create an OAuth app in the provider's console.
2. Register this redirect (callback) URL, where `BETTER_AUTH_URL` is your public
   base URL:

   | Provider | Redirect URL                                  |
   | -------- | --------------------------------------------- |
   | Google   | `${BETTER_AUTH_URL}/api/auth/callback/google` |
   | GitHub   | `${BETTER_AUTH_URL}/api/auth/callback/github` |

   For local development that is `http://localhost:3000/api/auth/callback/google`
   and `http://localhost:3000/api/auth/callback/github`.
3. Set the variables in `.env`:

   ```bash
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GITHUB_CLIENT_ID=...
   GITHUB_CLIENT_SECRET=...
   ```

4. Restart the server. No rebuild is needed: the sign-in and sign-up pages read
   the configured providers at request time.

Setting only one half of a pair (id without secret, or the reverse) stops the app
at boot with `GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together.`

## How it works

- `src/configs/auth-config.ts` builds `socialProviders` for better-auth and an
  `enabledOAuthProviders` list for the UI. Google uses
  `prompt: "select_account"`.
- `SocialSignIn` (`src/features/auth/components/social-sign-in.tsx`) renders one
  button per enabled provider, or nothing when none are configured.
- Clicking calls `authClient.signIn.social({ provider, callbackURL })`. The
  callback URL is the `callback-url` query parameter, validated with
  `getSafeRedirectPath`, falling back to `/`.
- better-auth stores the link in the `account` table (`provider_id`, tokens). A
  user created through OAuth has no password. Account deletion for such users
  needs a fresh session instead of a password.

## Production notes

- The redirect URL must use your real public origin and HTTPS.
- `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` are both trusted origins. If you
  serve the app from a custom domain, set both consistently (the second one at
  build time).
- Rate limiting applies to `/api/auth/*` through better-auth's limiter, which
  includes the callback endpoints.
- Profile pictures from Google and GitHub are arbitrary `https:` URLs. The CSP
  `img-src` already allows `https:` for this reason.

## Adding another provider

1. Add the id to `OAUTH_PROVIDERS` in `src/shared/constants/auth.ts`.
2. Add `<PROVIDER>_CLIENT_ID` and `_SECRET` to `src/shared/env/server.ts`, and to
   the "set together" check at the bottom of that file.
3. Add the provider to `authConfig` (`socialProviders` and
   `enabledOAuthProviders`) in `src/configs/auth-config.ts`. See better-auth's
   documentation for the provider's option names.
4. Add a label and icon to the `PROVIDERS` map in `social-sign-in.tsx`.
5. Document the redirect URL here, in `.env.example` and in the
   [environment reference](../reference/environment-variables.md).
