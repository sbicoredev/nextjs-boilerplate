# Theming

You can configure colors, fonts, layout and sidebar behavior. Visitors on public
pages get light, dark or system mode, and signed-in users also get the full theme
customizer in the dashboard.

## How it is wired

| Area                  | Mechanism                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| Tokens                | CSS custom properties in `src/styles/globals.css` (`:root` and `.dark`)                                   |
| Presets               | `src/styles/presets/theme-*.css`, selected with `data-theme-preset` on `<html>`                           |
| Fonts                 | self-hosted through Fontsource, registered in `src/styles/fonts.css`, listed in `src/shared/lib/fonts.ts` |
| Dashboard preferences | Zustand store saved in the `dashboard-theme` cookie                                                       |
| Server-side render    | `getThemePreference()` (`~/features/theme/server`) reads the cookie so the first paint is correct         |
| Public pages          | `@wrksz/themes` `ThemeProvider` (class `dark` on `<html>`, follows the system setting)                    |

The defaults are in `DEFAULT_THEME_PREFERENCE` (`src/shared/constants/theme.ts`):

| Preference           | Default      | Options                                                                                               |
| -------------------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| `themeMode`          | `system`     | `system`, `dark`, `light`                                                                             |
| `themePreset`        | `default`    | `default`, `caffeine`, `catppuccin`, `elegant-luxury`, `modern-minimal`, `ocean-breeze`, `solar-dusk` |
| `fontPrimary`        | `geist`      | any key of `fontRegistry`                                                                             |
| `fontHeading`        | `montserrat` | any key of `fontRegistry`                                                                             |
| `pageDirection`      | `ltr`        | `ltr`, `rtl`                                                                                          |
| `pageLayout`         | `full-width` | `full-width`, `centered`                                                                              |
| `sidebarSide`        | `left`       | `left`, `right`                                                                                       |
| `sidebarVariant`     | `sidebar`    | `sidebar`, `floating`, `inset`                                                                        |
| `sidebarCollapsible` | `icon`       | `offcanvas`, `icon`, `none`                                                                           |

The cookie lasts 365 days (the expiry slides forward on every change) and uses
`SameSite=Strict`. The customizer panel opens
from the dashboard header (closed by default).

**The cookie is untrusted input.** It's readable and writable from the browser,
so `parseThemePreference()` (`src/features/theme/preference.ts`) validates it
with zod and recovers field by field: an unknown font after a rename, or a
hand-edited value, resets only that setting instead of breaking the page. Only
the preferences are persisted, not whether the panel is open.

**System mode.** The server can't know a visitor's OS setting, so for `system`
it renders light and a tiny inline script in `<head>` sets the class before first
paint (explicit `light` and `dark` are rendered on the server). After that,
`ThemeModeSync` (in `ThemeCustomizerContext`) keeps `<html class="dark">` in step
and follows OS changes live, without overwriting your saved "System" choice.

## Change the default look

The `default` preset is the Startline palette: navy and amber in dark mode, and a
darker amber on cool white in light mode so that links stay readable. Its color
variables are in `:root` and `.dark` in `src/styles/globals.css`. Use token
classes such as `bg-primary` in components instead of fixed colors. Emails, the
web app manifest and the files in `public/` cannot read these variables, so
change their colors separately.

Edit the `:root` and `.dark` blocks in `src/styles/globals.css`. The colors use
`oklch()`. The tokens follow shadcn/ui naming (`--background`, `--foreground`,
`--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`,
`--ring`, `--chart-1` to `--chart-5`, `--sidebar-*`, `--radius` and the shadow
variables). Components read these tokens, so changing them restyles the whole
app.

To change which preset new visitors get, set `themePreset` in
`DEFAULT_THEME_PREFERENCE`.

## Add a preset

1. Create `src/styles/presets/theme-<name>.css` with a light block and a dark
   block, following the existing files:

   ```css
   :root[data-theme-preset="my-brand"] {
     --background: oklch(0.99 0 0);
     --primary: oklch(0.55 0.2 260);
     /* ...every token the default theme defines... */
   }

   .dark[data-theme-preset="my-brand"] {
     --background: oklch(0.2 0 0);
     --primary: oklch(0.7 0.15 260);
   }
   ```

2. Import it in `src/styles/globals.css` next to the other presets.
3. Add `"my-brand"` to `THEME_PRESETS` in `src/shared/constants/theme.ts`.
4. That's all it takes for it to show up. The customizer in
   `src/features/theme/components/theme-customizer.tsx` builds its preset list
   from `THEME_PRESETS`.

## Add a font

Fonts are self-hosted, so builds never need to reach Google Fonts. That helps with
air-gapped Docker builds.

1. Run `pnpm add @fontsource-variable/<font>` (or `@fontsource/<font>` for static
   weights).
2. Import it in `src/styles/fonts.css` and define a `--font-<name>` custom
   property in the `:root` block there.
3. Add an entry to `fontRegistry` in `src/shared/lib/fonts.ts`
   (`{ label, cssVar }`). It then appears in the customizer.

Public and auth pages use `--font-geist` for body text and `--font-montserrat`
for headings. Their group layouts set that.

## Dark mode transitions

`src/styles/dark-mode-transition.css` and the `use-circular-transition` hook
produce the animated switch between light and dark. To turn the animation off,
remove the hook call in the toggle components.

## Right-to-left

Pick RTL in the customizer, or set `pageDirection: "rtl"`. The components are
generated with RTL support (`"rtl": true` in `components.json`), and the layout
uses logical utilities such as `ms-*` and `me-*`. Use those instead of `ml-*` and
`mr-*` in new code.

## Branding checklist

- `NEXT_PUBLIC_APP_NAME` and `NEXT_PUBLIC_APP_URL` (build time)
- `src/configs/site-config.ts`: description, author, social links, repository
- `public/`: `logo.svg`, `icon.svg`, `favicon.ico`, `apple-icon.png`,
  `icon-192.png`, `icon-512.png`, `opengraph-image.png`
- `src/shared/components/logo.tsx`
