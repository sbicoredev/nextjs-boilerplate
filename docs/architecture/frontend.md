# Frontend

React 19 with the Next.js App Router, Tailwind CSS 4 and shadcn/ui components.

## Layout tree and rendering strategy

The root layout renders only `<Providers>` (the TanStack Query client, the
tooltip provider and the toaster). It has no `<html>`, and each route group
supplies its own.

| Group         | `<html>` set up by       | Theme source                                        | Rendering |
| ------------- | ------------------------ | --------------------------------------------------- | --------- |
| `(site)`      | `(site)/layout.tsx`      | `@wrksz/themes` `ThemeProvider` (class on `<html>`) | static    |
| `(auth)`      | `(auth)/layout.tsx`      | same                                                | per page  |
| `(dashboard)` | `(dashboard)/layout.tsx` | `dashboard-theme` cookie read on the server         | dynamic   |

Among the auth pages, `/forgot-password` is static. `/signin` and `/signup` are
dynamic because they check the session, and `/verify-email` and
`/reset-password` because they read a flow cookie.

The root layout stays free of `cookies()` and `headers()` for a reason. Next.js
decides whether a route is static by looking at its whole layout tree, so one
cookie read in the root layout would make every page dynamic. Instead:

- The **dashboard** is behind a login and already dynamic. So
  `(dashboard)/dashboard/layout.tsx` checks the session and loads the
  notifications, and the group layout reads the theme cookie.
- **Public pages** read the session in the browser with
  `authClient.useSession()`. The header and the home page button can then adapt
  to the visitor without making the page dynamic. `AuthContext` (`useAuth()`)
  exists only inside the dashboard.

`src/app/global-not-found.tsx` returns a complete HTML document for URLs that
match no route. It has to, because the root layout has no `<html>` to wrap the
plain `not-found.tsx`. It needs `experimental.globalNotFound` in
`next.config.ts`.

The static Content-Security-Policy (see
[Security](../operations/security.md#content-security-policy)) is a second reason
for this design, since nonces would force every page to be dynamic.

## Data fetching

- **Server Components** call a feature's service (for example
  `getNotificationSummary(user.id)`) after a guard such as `requireUser()` or
  `requireAdmin()`.
- **Client Components** use TanStack Query hooks from `features/<name>/hooks`.
  Pass the server-fetched data as `initialData` from the one place that mounts
  first, so other consumers share the cached query.
- **Mutations** go through server actions wrapped in `useMutation`. The
  notification hooks show optimistic updates with rollback
  (`useOptimisticMutation`).

TanStack Query is configured in `src/shared/lib/query-client.ts`:

- `staleTime` is 60 seconds by default.
- A global `onError` for queries and mutations shows an error toast. It skips
  Next.js redirect errors, and any query or mutation that sets
  `meta: { skipGlobalHandler: true }`.
- The server gets a new client for every request, and the browser shares one
  client.

## State

| Kind                 | Tool                            | Example                                                    |
| -------------------- | ------------------------------- | ---------------------------------------------------------- |
| Server state         | TanStack Query                  | notifications, sessions list                               |
| UI preferences       | Zustand with cookie persistence | theme customizer (`src/shared/contexts/theme-context.tsx`) |
| Forms                | TanStack Form + Zod             | sign-in, sign-up, settings forms                           |
| Session in dashboard | React context                   | `useAuth()`                                                |

The theme store is saved to a cookie (`dashboard-theme`, `SameSite=Strict`,
365 days, sliding) through `createCookieStorage`
(`src/shared/lib/zustand-cookie-storage.ts`, which uses the Cookie Store API).
A cookie works better than `localStorage` here, because the server can read it
and render the right theme on the first paint.

## Components

- `src/shared/components/ui/`: shadcn/ui primitives (style `base-vega`, built on
  `@base-ui/react`, Lucide icons, RTL support). Add more with
  `pnpm ui:add <component>`. These files are left out of coverage.
- `src/shared/components/` has shared composites: `user-avatar`, `logo`, and the
  form pieces in `form/` (`useAppForm`, `TextField`, `OtpField`, `SubmitButton`,
  `FormError`).
- Feature components live in `features/<name>/components`.
- The app chrome is two features, because it uses other features: the public
  header and footer are in `features/site-layout`, and the sidebar, breadcrumbs
  and command menu are in `features/dashboard-layout`. They're separate so that
  public pages don't download dashboard code through a shared barrel.

The `cn()` helper in `cn` merges Tailwind classes.

## Navigation

The dashboard sidebar is built from data in `src/configs/dashboard-config.ts`
(`dashboardNav`). An item is either a link (`url`) or a group (`parentUrl` with
child `items`). `adminOnly: true` hides it from non-admins in the sidebar and the
command menu (`visible-nav.ts`), but the page itself still has to call
`requireAdmin()`.

## Styling and theming

Tailwind CSS 4 is configured in CSS (`src/styles/globals.css`), not in a config
file. The design tokens are CSS custom properties (`--background`, `--primary`,
`--radius`, and the chart and sidebar colors), defined for `:root` and `.dark`.
Seven theme presets, the fonts and the dark-mode transitions are imported from
`src/styles/`. See [Theming](../guides/theming.md).

## Metadata and SEO

- `constructMetadata()` (`src/shared/lib/construct-metadata.ts`) builds titles
  (`%s - <site name>`) and the Open Graph and Twitter tags from `siteConfig`.
- `sitemap.ts` lists only public routes, taken from `AUTH_ROUTES`.
- `robots.ts` disallows `/dashboard` and `/api/`.
- `manifest.ts` takes its name and description from `siteConfig`. Its colors
  are set in the file.
- The home page (`src/app/(site)/page.tsx`) sets its own title and canonical URL
  and adds `SoftwareSourceCode` structured data (JSON-LD).

## Home page

The home page is always dark: its wrapper has the `dark` class, so it uses the
dark values of the same tokens as the rest of the app. It passes
`hideThemeToggle` to `SiteHeader`. The page is static; only the header, the main
button and the copy button run in the browser.

Global styles truncate headings to one line. Add `whitespace-normal` to a heading
that needs to wrap.

## Accessibility and internationalization

The theme customizer can switch the dashboard to right-to-left (`pageDirection`),
and the shadcn configuration turns on RTL support. The `lang` attribute is fixed
to `en` for now, and there's no translation layer.
