import { z } from "zod";

import type { FontKey, ThemePreference } from "~/constants/theme";
import {
  DEFAULT_THEME_PREFERENCE as D,
  PAGE_DIRECTION,
  PAGE_LAYOUT,
  SIDEBAR_COLLAPSIBLE,
  SIDEBAR_SIDE,
  SIDEBAR_VARIANT,
  THEME_MODE,
  THEME_PRESETS,
} from "~/constants/theme";
import { fontRegistry } from "~/lib/fonts";

const fontKeys = Object.keys(fontRegistry) as [FontKey, ...FontKey[]];

/**
 * Every field recovers on its own via `.catch(default)`: a stale value (a font
 * renamed in a later release, a removed preset) or a hand-edited cookie only
 * resets THAT setting instead of failing the whole parse.
 */
const themePreferenceSchema = z.object({
  isCustomizerOpen: z.boolean().catch(D.isCustomizerOpen),
  themeMode: z.enum(THEME_MODE).catch(D.themeMode),
  themePreset: z.enum(THEME_PRESETS).catch(D.themePreset),
  fontPrimary: z.enum(fontKeys).catch(D.fontPrimary),
  fontHeading: z.enum(fontKeys).catch(D.fontHeading),
  pageDirection: z.enum(PAGE_DIRECTION).catch(D.pageDirection),
  pageLayout: z.enum(PAGE_LAYOUT).catch(D.pageLayout),
  sidebarSide: z.enum(SIDEBAR_SIDE).catch(D.sidebarSide),
  sidebarVariant: z.enum(SIDEBAR_VARIANT).catch(D.sidebarVariant),
  sidebarCollapsible: z.enum(SIDEBAR_COLLAPSIBLE).catch(D.sidebarCollapsible),
});

/**
 * Parses the raw `dashboard-theme` cookie value (zustand `persist` format:
 * `{ state, version }`). The cookie is readable and writable by the browser,
 * so it is untrusted input: this never throws and always returns a complete,
 * valid preference.
 */
export function parseThemePreference(raw: string | undefined): ThemePreference {
  if (!raw) {
    return D;
  }
  let state: unknown;
  try {
    state = (JSON.parse(raw) as { state?: unknown } | null)?.state;
  } catch {
    return D;
  }
  const parsed = themePreferenceSchema.safeParse(
    state && typeof state === "object" ? state : {}
  );
  return parsed.success ? parsed.data : D;
}
