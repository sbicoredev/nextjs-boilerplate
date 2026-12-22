import { siteConfig } from "~/configs/site-config";
import { ThemeCustomizerContext } from "~/contexts/theme-context";
import { getThemePreference } from "~/features/theme/server";
import { cssVars } from "~/lib/css-vars";
import { fontRegistry } from "~/lib/fonts";
import { SYSTEM_THEME_SCRIPT } from "~/lib/theme-mode";

export default async function DashboardGroupLayout({
  children,
}: React.PropsWithChildren) {
  const preference = await getThemePreference();
  const allowedFonts = Object.entries(fontRegistry).map(([key, f]) => ({
    value: key as keyof typeof fontRegistry,
    label: f.label,
  }));
  // Only an explicit "dark" can be rendered on the server. "system" depends on
  // the visitor's OS, so it starts light and the head script below resolves it
  // before first paint (then ThemeModeSync keeps it in step).
  const isDark = preference.themeMode === "dark";

  return (
    <html
      className={isDark ? "dark" : ""}
      data-theme-preset={preference.themePreset}
      dir={preference.pageDirection}
      lang={siteConfig.language}
      style={{
        ...cssVars({
          "--font-sans": `var(${fontRegistry[preference.fontPrimary].cssVar})`,
          "--font-heading": `var(${fontRegistry[preference.fontHeading].cssVar})`,
        }),
        colorScheme:
          preference.themeMode === "system"
            ? undefined
            : isDark
              ? "dark"
              : "light",
      }}
      // The head script / ThemeModeSync may change class + color-scheme.
      suppressHydrationWarning
    >
      {preference.themeMode === "system" && (
        <head>
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, constant string (no user input); must run before first paint to avoid a theme flash. */}
          <script dangerouslySetInnerHTML={{ __html: SYSTEM_THEME_SCRIPT }} />
        </head>
      )}
      <body>
        <ThemeCustomizerContext
          allowedFonts={allowedFonts}
          themeStoreState={preference}
        >
          {children}
        </ThemeCustomizerContext>
      </body>
    </html>
  );
}
