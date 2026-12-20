"use client";

import type { PropsWithChildren } from "react";
import { createContext, useContext, useLayoutEffect, useState } from "react";
import type { StoreApi } from "zustand";
import { createStore, useStore } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type {
  FontKey,
  PageDirection,
  PageLayout,
  SidebarCollapsible,
  SidebarSide,
  SidebarVariant,
  ThemeMode,
  ThemePreference,
  ThemePreset,
} from "~/constants/theme";
import {
  DASHBOARD_THEME_COOKIE_NAME,
  DEFAULT_THEME_PREFERENCE,
} from "~/constants/theme";
import { applyDarkClass, resolveDark } from "~/lib/theme-mode";
import { createCookieStorage } from "~/lib/zustand-cookie-storage";

type ThemeCustomizerStore = ThemePreference & {
  _hydrated: boolean;
  setCustomizerOpen: (v: boolean) => void;
  setThemeMode: (v: ThemeMode) => void;
  setThemePreset: (v: ThemePreset) => void;
  setFontPrimary: (v: FontKey) => void;
  setFontHeading: (v: FontKey) => void;
  setPageDirection: (v: PageDirection) => void;
  setPageLayout: (v: PageLayout) => void;
  setSidebarSide: (v: SidebarSide) => void;
  setSidebarVariant: (v: SidebarVariant) => void;
  setSidebarCollapsible: (v: SidebarCollapsible) => void;
  setHydrated: (v: boolean) => void;
  reset: () => void;
};

const createThemeCustomizerStore = (init: ThemePreference) =>
  createStore<ThemeCustomizerStore>()(
    persist(
      (set) => ({
        isCustomizerOpen: DEFAULT_THEME_PREFERENCE.isCustomizerOpen,
        themeMode: init.themeMode,
        themePreset: init.themePreset,
        fontPrimary: init.fontPrimary,
        fontHeading: init.fontHeading,
        pageDirection: init.pageDirection,
        pageLayout: init.pageLayout,
        sidebarSide: init.sidebarSide,
        sidebarVariant: init.sidebarVariant,
        sidebarCollapsible: init.sidebarCollapsible,
        _hydrated: false,
        setCustomizerOpen: (open) => set({ isCustomizerOpen: open }),
        setThemeMode: (themeMode) => set({ themeMode }),
        setThemePreset: (themePreset) => set({ themePreset }),
        setFontPrimary: (fontPrimary) => set({ fontPrimary }),
        setFontHeading: (fontHeading) => set({ fontHeading }),
        setPageDirection: (pageDirection) => set({ pageDirection }),
        setPageLayout: (pageLayout) => set({ pageLayout }),
        setSidebarSide: (sidebarSide) => set({ sidebarSide }),
        setSidebarVariant: (sidebarVariant) => set({ sidebarVariant }),
        setSidebarCollapsible: (sidebarCollapsible) =>
          set({ sidebarCollapsible }),
        setHydrated: (_hydrated) => set({ _hydrated }),
        reset: () => set({ ...DEFAULT_THEME_PREFERENCE }),
      }),
      {
        name: DASHBOARD_THEME_COOKIE_NAME,
        storage: createJSONStorage(() =>
          createCookieStorage({
            sameSite: "strict",
            expires: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
          })
        ),
        // Persist preferences only: not `_hydrated` or whether the panel is open.
        partialize: (s) => ({
          themeMode: s.themeMode,
          themePreset: s.themePreset,
          fontPrimary: s.fontPrimary,
          fontHeading: s.fontHeading,
          pageDirection: s.pageDirection,
          pageLayout: s.pageLayout,
          sidebarSide: s.sidebarSide,
          sidebarVariant: s.sidebarVariant,
          sidebarCollapsible: s.sidebarCollapsible,
        }),
        onRehydrateStorage: () => (state) => {
          state?.setHydrated(true);
        },
      }
    )
  );

type ContextState = {
  store: StoreApi<ThemeCustomizerStore>;
  allowedFonts: { value: string; label: string }[];
};

const Context = createContext<ContextState | null>(null);

/**
 * Keeps <html class="dark"> and `color-scheme` in step with the saved mode.
 * Lives in the provider (not in a toggle button) so it works wherever the
 * dashboard renders. For `system` it applies the OS preference now and follows
 * later changes WITHOUT rewriting the saved mode, so "System" stays selected.
 * Layout effect: when a toggle runs this inside a View Transition, the class
 * is already updated before the "after" snapshot is taken.
 */
function ThemeModeSync({ store }: { store: StoreApi<ThemeCustomizerStore> }) {
  const themeMode = useStore(store, (s) => s.themeMode);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (themeMode !== "system") {
      applyDarkClass(root, resolveDark(themeMode, false));
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    applyDarkClass(root, resolveDark("system", mq.matches));
    const onChange = (e: MediaQueryListEvent) =>
      applyDarkClass(root, resolveDark("system", e.matches));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [themeMode]);

  return null;
}

export const ThemeCustomizerContext = ({
  children,
  allowedFonts,
  themeStoreState,
}: PropsWithChildren<{
  themeStoreState: ThemePreference;
  allowedFonts: { value: string; label: string }[];
}>) => {
  const [store] = useState(() => createThemeCustomizerStore(themeStoreState));

  return (
    <Context value={{ store, allowedFonts }}>
      <ThemeModeSync store={store} />
      {children}
    </Context>
  );
};

function useThemeContext() {
  const context = useContext(Context);
  if (!context) {
    throw new Error(
      "Theme hooks must be used inside <ThemeCustomizerContext>."
    );
  }
  return context;
}

export const useThemeCustomizer = () => useThemeContext();

const identity = <S,>(s: S) => s;

export function useThemeCustomizerStore(): ThemeCustomizerStore;
export function useThemeCustomizerStore<T>(
  selector: (s: ThemeCustomizerStore) => T
): T;
export function useThemeCustomizerStore<T>(
  selector?: (s: ThemeCustomizerStore) => T
) {
  const { store } = useThemeContext();
  return useStore(
    store,
    (selector ?? identity) as (s: ThemeCustomizerStore) => T
  );
}
