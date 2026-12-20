import type { CSSProperties } from "react";

type CssVars = Record<`--${string}`, string | number | undefined>;

/**
 * Typed way to set CSS custom properties from React's `style` prop (which
 * doesn't accept `--*` keys). Merge with regular properties via spread:
 * `style={{ ...cssVars({ "--x": "1px" }), color: "red" }}`.
 */
export const cssVars = (vars: CssVars): CSSProperties => vars as CSSProperties;
