import type {
  PAGE_DIRECTION,
  PAGE_LAYOUT,
  SIDEBAR_COLLAPSIBLE,
  SIDEBAR_SIDE,
  SIDEBAR_VARIANT,
  THEME_MODE,
  THEME_PRESETS,
} from "~/constants/theme";
import type { fontRegistry } from "~/lib/fonts";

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
