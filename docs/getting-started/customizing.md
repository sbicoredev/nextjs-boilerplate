# Customizing the template

Everything below is placeholder content that ships with the template. Work
through the checklist before you launch a product built on it.

## Replace before shipping

| What                                                                        | Where                                                                                                                                                   |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App name, URL (the env vars)                                                | `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`, `BETTER_AUTH_URL` in `.env`                                                                              |
| Name, description, keywords, language                                       | `siteConfig` in `src/configs/site-config.ts`                                                                                                            |
| Brand colors (light and dark)                                               | `:root` and `.dark` in `src/styles/globals.css`                                                                                                         |
| Home page headline, setup commands and feature list                         | `src/app/(site)/page.tsx` and `home-cta.tsx`. The structured data there also states the MIT license                                                     |
| App theme color (installed web app)                                         | `src/app/manifest.ts`                                                                                                                                   |
| README screenshot                                                           | `docs/images/home.png`                                                                                                                                  |
| Author credit (footer, metadata)                                            | `siteConfig.author`: your name, GitHub, X, LinkedIn, email. Remove the footer links you don't want in `features/site-layout/components/site-footer.tsx` |
| Product X account                                                           | `siteConfig.social.x` (a handle without `@`). Empty means no `twitter:site` tag                                                                         |
| Terms of Service / Privacy Policy                                           | `siteConfig.legal`. While a URL is empty the sign-in and sign-up consent line shows plain text, not a dead link                                         |
| Repository link in the header                                               | `siteConfig.githubRepo`                                                                                                                                 |
| Icons, logo and share image                                                 | `public/`: `favicon.ico`, `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-icon.png`, `logo.svg`, `opengraph-image.png` (1200x630)                    |
| Auth side artwork                                                           | `public/assets/auth-side.svg`, used by `features/auth/components/auth-side-image.tsx`                                                                   |
| Sender address and email copy                                               | `EMAIL_FROM`, `src/server/email/templates/`                                                                                                             |
| Admin account for development                                               | `pnpm db:seed` (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`; a random password is printed once if you don't set one)                                      |
| Security headers and CSP (add any third-party script or image host you use) | `next.config.ts`                                                                                                                                        |

## Demo content you can delete

- **The dashboard home page** (`src/app/(dashboard)/dashboard/page.tsx` and the
  files next to it: `overview.tsx`, `total-visitor.tsx`, `recent-sales.tsx`,
  `stats-card.tsx`) uses hard-coded sample data and charts. Replace it with your
  own overview.
- **The notification welcome message** (`features/notification/server/welcome.ts`).
  It also exercises the notification pipeline end to end.
- **The theme customizer** (`features/theme`) if you don't want end users to
  restyle the dashboard. Remove the trigger from the dashboard header and
  `ThemeCustomizerContext` from `src/app/(dashboard)/layout.tsx`.

## Two theme systems, on purpose

Public pages (`(site)`, `(auth)`, the 404 page) use `@wrksz/themes`: client-only,
no cookie read, so those pages stay statically renderable. The dashboard is
already dynamic (it checks the session), so it uses a cookie-backed store that
the server can read for a correct first paint. They keep separate preferences.
If you'd rather have one system, move the dashboard onto `@wrksz/themes` and drop
`src/features/theme/utils.ts`; see [Theming](../guides/theming.md).
