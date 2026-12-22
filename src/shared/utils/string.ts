/** Convert a string to Title Case. */
export function toTitleCase(str: string): string {
  if (!str) {
    return "";
  }
  return str.replace(/\b\w/gu, (c) => c.toUpperCase());
}
