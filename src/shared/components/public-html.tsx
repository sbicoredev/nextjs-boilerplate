import { ThemeProvider } from "@wrksz/themes";

import { siteConfig } from "~/configs/site-config";
import { cssVars } from "~/lib/css-vars";

/**
 * <html>/<body> shell shared by the public route groups ((site), (auth)) and
 * global-not-found. The root layout renders no <html> on purpose (see
 * app/layout.tsx), so each group needs one; this keeps them identical.
 * Theme: `@wrksz/themes`, client-only, no cookie read (keeps pages static).
 * The dashboard has its own shell because its theme is cookie-driven.
 * `suppressHydrationWarning`: the theme provider sets the `dark` class before
 * React hydrates. Fonts come from the `:root` block in styles/fonts.css.
 */
export function PublicHtml({ children }: React.PropsWithChildren) {
  return (
    <html
      lang={siteConfig.language}
      style={cssVars({
        "--font-sans": "var(--font-geist)",
        "--font-heading": "var(--font-montserrat)",
      })}
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          disableTransitionOnChange
          enableSystem
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
