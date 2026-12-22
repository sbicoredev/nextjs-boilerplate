"use client";

import type { PropsWithChildren } from "react";
import { createContext, useContext, useEffect, useState } from "react";
import type { StoreApi } from "zustand";
import { createStore, useStore } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  DASHBOARD_THEME_COOKIE_NAME,
  DEFAULT_THEME_PREFERENCE,
} from "~/constants/theme";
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
} from "~/domain/theme";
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

const THEME_COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

const createThemeCustomizerStore = (init: ThemePreference) =>
  createStore<ThemeCustomizerStore>()(
    persist(
      (set) => ({
        isCustomizerOpen: false,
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
        reset: () =>
          set((s) => ({
            ...DEFAULT_THEME_PREFERENCE,
            isCustomizerOpen: s.isCustomizerOpen,
          })),
      }),
      {
        name: DASHBOARD_THEME_COOKIE_NAME,
        storage: createJSONStorage(() =>
          createCookieStorage({
            sameSite: "strict",
            // A function, so every write pushes the expiry forward.
            expires: () => Date.now() + THEME_COOKIE_MAX_AGE_MS,
          })
        ),
        // Only the preference itself: not the setters, `_hydrated` or the
        // open/closed state of the customizer panel.
        partialize: ({
          _hydrated,
          isCustomizerOpen,
          setCustomizerOpen,
          setThemeMode,
          setThemePreset,
          setFontPrimary,
          setFontHeading,
          setPageDirection,
          setPageLayout,
          setSidebarSide,
          setSidebarVariant,
          setSidebarCollapsible,
          setHydrated,
          reset,
          ...preference
        }) => preference,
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

/**
 * Keeps `<html class="dark">` and `color-scheme` in step with the stored mode.
 * In "system" mode it follows the OS, now and on later changes, but never
 * overwrites the saved "system" choice. Explicit modes ignore the OS and
 * don't subscribe to it. Lives here (not in a toggle) so it applies on every
 * page under the provider, whether or not a theme control is mounted.
 */
const ThemeModeSync = ({
  store,
}: {
  store: StoreApi<ThemeCustomizerStore>;
}) => {
  const themeMode = useStore(store, (s) => s.themeMode);

  useEffect(() => {
    const root = document.documentElement;
    if (themeMode !== "system") {
      applyDarkClass(root, resolveDark(themeMode, false));
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    applyDarkClass(root, resolveDark(themeMode, mq.matches));
    const onChange = (e: MediaQueryListEvent) =>
      applyDarkClass(root, resolveDark(themeMode, e.matches));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [themeMode]);

  return null;
};

export const useThemeCustomizer = () => {
  const context = useContext(Context);
  if (!context) {
    throw new Error("Lack of ThemeCustomizerContext");
  }
  return context;
};

export function useThemeCustomizerStore(): ThemeCustomizerStore;
export function useThemeCustomizerStore<T>(
  selector: (s: ThemeCustomizerStore) => T
): T;
export function useThemeCustomizerStore<T>(
  selector?: (s: ThemeCustomizerStore) => T
) {
  const context = useContext(Context);
  if (!context) {
    throw new Error("Lack of ThemeCustomizerContext");
  }
  // biome-ignore lint/style/noNonNullAssertion: `useStore` defaults a missing selector to identity; the overloads just can't express it.
  return useStore(context.store, selector!);
}
