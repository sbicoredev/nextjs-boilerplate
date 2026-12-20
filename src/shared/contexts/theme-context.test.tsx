import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { Component } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ThemeMode } from "~/constants/theme";
import { DEFAULT_THEME_PREFERENCE } from "~/constants/theme";

import { ThemeCustomizerContext, useThemeCustomizer } from "./theme-context";

const cookieStore = {
  get: vi.fn(async () => undefined),
  set: vi.fn(async () => undefined),
  delete: vi.fn(async () => undefined),
};

/** A controllable `prefers-color-scheme: dark` media query. */
function mockOs(initialDark: boolean) {
  const listeners = new Set<(e: { matches: boolean }) => void>();
  const mq = {
    matches: initialDark,
    addEventListener: (_: string, cb: (e: { matches: boolean }) => void) =>
      listeners.add(cb),
    removeEventListener: (_: string, cb: (e: { matches: boolean }) => void) =>
      listeners.delete(cb),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => mq)
  );
  return {
    listenerCount: () => listeners.size,
    setDark(dark: boolean) {
      mq.matches = dark;
      for (const cb of listeners) {
        cb({ matches: dark });
      }
    },
  };
}

let store: ReturnType<typeof useThemeCustomizer>["store"];
function Probe() {
  ({ store } = useThemeCustomizer());
  return null;
}

const mount = (themeMode: ThemeMode) =>
  render(
    <ThemeCustomizerContext
      allowedFonts={[]}
      themeStoreState={{ ...DEFAULT_THEME_PREFERENCE, themeMode }}
    >
      <Probe />
    </ThemeCustomizerContext>
  );

const root = () => document.documentElement;

beforeEach(() => {
  vi.stubGlobal("cookieStore", cookieStore);
  cookieStore.set.mockClear();
});

afterEach(() => {
  root().className = "";
  root().style.colorScheme = "";
  vi.unstubAllGlobals();
});

describe("ThemeCustomizerContext: mode sync", () => {
  it("system + OS light: applies light immediately (this used to be skipped)", () => {
    mockOs(false);
    root().classList.add("dark"); // what the server used to render for 'system'
    mount("system");
    expect(root().classList.contains("dark")).toBe(false);
    expect(root().style.colorScheme).toBe("light");
  });

  it("system + OS dark: applies dark", () => {
    mockOs(true);
    mount("system");
    expect(root().classList.contains("dark")).toBe(true);
  });

  it("follows OS changes live WITHOUT overwriting the saved 'system' choice", () => {
    const os = mockOs(false);
    mount("system");
    act(() => os.setDark(true));
    expect(root().classList.contains("dark")).toBe(true);
    act(() => os.setDark(false));
    expect(root().classList.contains("dark")).toBe(false);
    expect(store.getState().themeMode).toBe("system");
  });

  it("explicit modes ignore the OS and stop listening to it", () => {
    const os = mockOs(true);
    mount("light");
    expect(root().classList.contains("dark")).toBe(false);
    expect(os.listenerCount()).toBe(0);
    act(() => os.setDark(false));
    expect(root().classList.contains("dark")).toBe(false);
  });

  it("switching modes updates the class, and unsubscribes from the OS", () => {
    const os = mockOs(false);
    mount("system");
    expect(os.listenerCount()).toBe(1);
    act(() => {
      store.getState().setThemeMode("dark");
    });
    expect(root().classList.contains("dark")).toBe(true);
    expect(os.listenerCount()).toBe(0);
    act(() => {
      store.getState().setThemeMode("light");
    });
    expect(root().classList.contains("dark")).toBe(false);
  });

  it("removes its OS listener on unmount", () => {
    const os = mockOs(false);
    const view = mount("system");
    expect(os.listenerCount()).toBe(1);
    view.unmount();
    expect(os.listenerCount()).toBe(0);
  });
});

describe("ThemeCustomizerContext: persistence", () => {
  it("saves preferences only, not UI state", async () => {
    mockOs(false);
    mount("dark");
    act(() => {
      store.getState().setCustomizerOpen(true);
      store.getState().setThemePreset("solar-dusk");
    });
    await vi.waitFor(() => expect(cookieStore.set).toHaveBeenCalled());
    const call = cookieStore.set.mock.calls.at(-1) as unknown as [
      { value: string },
    ];
    const saved = JSON.parse(call[0].value).state as Record<string, unknown>;
    expect(saved.themePreset).toBe("solar-dusk");
    expect(saved).not.toHaveProperty("isCustomizerOpen");
    expect(saved).not.toHaveProperty("_hydrated");
  });

  it("reset() restores defaults and leaves the panel closed", () => {
    mockOs(false);
    mount("dark");
    act(() => {
      store.getState().setThemePreset("solar-dusk");
      store.getState().reset();
    });
    expect(store.getState().themePreset).toBe(
      DEFAULT_THEME_PREFERENCE.themePreset
    );
    expect(store.getState().isCustomizerOpen).toBe(false);
  });
});

// React 19 reports render errors through the root's error handlers instead of
// throwing from render(), so catch with an error boundary.
class Boundary extends Component<
  { children: ReactNode; onError: (e: Error) => void },
  { failed: boolean }
> {
  override state: { failed: boolean } = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error) {
    this.props.onError(error);
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

describe("theme hooks outside the provider", () => {
  it("throw a helpful error", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onError = vi.fn();
    render(
      <Boundary onError={onError}>
        <Probe />
      </Boundary>
    );
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]?.[0].message).toMatch(
      /ThemeCustomizerContext/u
    );
    spy.mockRestore();
  });
});
