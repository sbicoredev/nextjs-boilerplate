import type { fontRegistry } from "~/lib/fonts";

export const DASHBOARD_THEME_COOKIE_NAME = "dashboard-theme";

export const THEME_MODE = ["system", "dark", "light"] as const;

export const THEME_PRESETS = [
  "default",
  "caffeine",
  "catppuccin",
  "elegant-luxury",
  "modern-minimal",
  "ocean-breeze",
  "solar-dusk",
] as const;

export const PAGE_DIRECTION = ["rtl", "ltr"] as const;
export const PAGE_LAYOUT = ["full-width", "centered"] as const;

export const SIDEBAR_SIDE = ["left", "right"] as const;
export const SIDEBAR_VARIANT = ["sidebar", "floating", "inset"] as const;
export const SIDEBAR_COLLAPSIBLE = ["offcanvas", "icon", "none"] as const;

export type ThemeMode = (typeof THEME_MODE)[number];
export type ThemePreset = (typeof THEME_PRESETS)[number];
export type FontKey = keyof typeof fontRegistry;
export type PageDirection = (typeof PAGE_DIRECTION)[number];
export type PageLayout = (typeof PAGE_LAYOUT)[number];
export type SidebarSide = (typeof SIDEBAR_SIDE)[number];
export type SidebarVariant = (typeof SIDEBAR_VARIANT)[number];
export type SidebarCollapsible = (typeof SIDEBAR_COLLAPSIBLE)[number];

export type ThemePreference = {
  isCustomizerOpen: boolean;
  themeMode: ThemeMode;
  themePreset: ThemePreset;
  fontPrimary: FontKey;
  fontHeading: FontKey;
  pageLayout: PageLayout;
  pageDirection: PageDirection;
  sidebarSide: SidebarSide;
  sidebarVariant: SidebarVariant;
  sidebarCollapsible: SidebarCollapsible;
};

export const DEFAULT_THEME_PREFERENCE: ThemePreference = {
  // Closed by default; the live store has always started closed, this value
  // used to say `true`, so `reset()` popped the panel open.
  isCustomizerOpen: false,
  themeMode: "system",
  themePreset: "default",
  fontPrimary: "geist",
  fontHeading: "montserrat",
  pageDirection: "ltr",
  pageLayout: "full-width",
  sidebarSide: "left",
  sidebarVariant: "sidebar",
  sidebarCollapsible: "icon",
};
