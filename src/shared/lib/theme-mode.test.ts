import { afterEach, describe, expect, it, vi } from "vitest";

import { applyDarkClass, resolveDark, SYSTEM_THEME_SCRIPT } from "./theme-mode";

afterEach(() => {
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
  vi.unstubAllGlobals();
});

describe("resolveDark", () => {
  it.each([
    ["dark", false, true],
    ["dark", true, true],
    ["light", true, false],
    ["light", false, false],
    ["system", true, true],
    ["system", false, false],
  ] as const)("%s (OS dark: %s) -> %s", (mode, osDark, expected) => {
    expect(resolveDark(mode, osDark)).toBe(expected);
  });
});

describe("applyDarkClass", () => {
  it("toggles the class and color-scheme together", () => {
    const root = document.documentElement;
    applyDarkClass(root, true);
    expect(root.classList.contains("dark")).toBe(true);
    expect(root.style.colorScheme).toBe("dark");
    applyDarkClass(root, false);
    expect(root.classList.contains("dark")).toBe(false);
    expect(root.style.colorScheme).toBe("light");
  });
});

describe("SYSTEM_THEME_SCRIPT (runs in <head> before first paint)", () => {
  const run = (osDark: boolean) => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: osDark }))
    );
    // The script is a constant string we ship; evaluating it is the point.
    new Function(SYSTEM_THEME_SCRIPT)();
  };

  it("adds `dark` when the OS prefers dark", () => {
    run(true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("leaves the page light when the OS prefers light", () => {
    document.documentElement.classList.add("dark"); // stale class
    run(false);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("never throws if matchMedia is missing", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(() => new Function(SYSTEM_THEME_SCRIPT)()).not.toThrow();
  });
});
