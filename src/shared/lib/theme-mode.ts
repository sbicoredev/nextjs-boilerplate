import type { ThemeMode } from "~/contexts/theme-context";

/** `system` can only be resolved in the browser, from the OS preference. */
export const resolveDark = (mode: ThemeMode, systemPrefersDark: boolean) =>
  mode === "system" ? systemPrefersDark : mode === "dark";

export const applyDarkClass = (root: HTMLElement, dark: boolean) => {
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
};

/**
 * Runs in <head> before first paint, only when the saved mode is `system`
 * (for explicit light/dark the server already renders the right class).
 * Prevents a flash of the wrong theme for people whose OS isn't dark.
 */
export const SYSTEM_THEME_SCRIPT =
  '(function(){try{var d=window.matchMedia("(prefers-color-scheme: dark)").matches;var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}})()';
