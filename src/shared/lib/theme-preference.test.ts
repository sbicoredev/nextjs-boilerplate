import { describe, expect, it } from "vitest";

import { DEFAULT_THEME_PREFERENCE } from "~/constants/theme";

import { parseThemePreference } from "./theme-preference";

const cookie = (state: unknown) => JSON.stringify({ state, version: 0 });

describe("parseThemePreference", () => {
  it("returns the defaults when there is no cookie", () => {
    expect(parseThemePreference(undefined)).toEqual(DEFAULT_THEME_PREFERENCE);
    expect(parseThemePreference("")).toEqual(DEFAULT_THEME_PREFERENCE);
  });

  it("round-trips a valid preference", () => {
    const saved = {
      ...DEFAULT_THEME_PREFERENCE,
      themeMode: "dark",
      themePreset: "ocean-breeze",
      fontPrimary: "roboto",
      sidebarSide: "right",
    };
    expect(parseThemePreference(cookie(saved))).toEqual(saved);
  });

  it.each([
    ["not json at all", "{{{"],
    ["json null", "null"],
    ["a json string", '"dark"'],
    ["a json array", "[]"],
    ["state is null", cookie(null)],
    ["state is a string", cookie("dark")],
    ["state is an array", cookie([1, 2])],
  ])("never throws and falls back to defaults: %s", (_name, raw) => {
    expect(() => parseThemePreference(raw)).not.toThrow();
    expect(parseThemePreference(raw)).toEqual(DEFAULT_THEME_PREFERENCE);
  });

  it("recovers field by field: a stale font only resets that field", () => {
    // e.g. a font that was renamed or removed in a later release.
    const parsed = parseThemePreference(
      cookie({
        ...DEFAULT_THEME_PREFERENCE,
        themeMode: "light",
        fontPrimary: "comic-sans",
        fontHeading: 42,
        themePreset: "does-not-exist",
      })
    );
    expect(parsed.themeMode).toBe("light"); // kept
    expect(parsed.fontPrimary).toBe(DEFAULT_THEME_PREFERENCE.fontPrimary);
    expect(parsed.fontHeading).toBe(DEFAULT_THEME_PREFERENCE.fontHeading);
    expect(parsed.themePreset).toBe(DEFAULT_THEME_PREFERENCE.themePreset);
  });

  it("fills in fields missing from an older cookie", () => {
    expect(parseThemePreference(cookie({ themeMode: "dark" }))).toEqual({
      ...DEFAULT_THEME_PREFERENCE,
      themeMode: "dark",
    });
  });

  it("always produces a font key the layout can look up", async () => {
    const { fontRegistry } = await import("~/lib/fonts");
    const parsed = parseThemePreference(
      cookie({ fontPrimary: "__proto__", fontHeading: "constructor" })
    );
    expect(fontRegistry[parsed.fontPrimary].cssVar).toMatch(/^--font-/u);
    expect(fontRegistry[parsed.fontHeading].cssVar).toMatch(/^--font-/u);
  });

  it("starts with the customizer closed (it used to default to open)", () => {
    expect(DEFAULT_THEME_PREFERENCE.isCustomizerOpen).toBe(false);
  });
});
