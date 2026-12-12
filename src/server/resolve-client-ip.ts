/**
 * Pure IP-extraction logic with no Next.js or env imports, so it can be unit
 * tested (see resolve-client-ip.test.ts). The env-aware wrapper lives in get-ip.ts.
 *
 * Why this is not just `x-forwarded-for.split(",")[0]`: the LEFT-most entry
 * of x-forwarded-for is whatever the client sent, so using it lets anyone
 * pick their own rate-limit bucket by adding a header. Each trusted proxy
 * appends the address it saw to the RIGHT, so the real client is `hops`
 * entries from the right, where `hops` is the number of proxies you run.
 *
 * Next.js 15+ no longer exposes `request.ip`, so headers are the only signal.
 * Point `CLIENT_IP_HEADER` at a header your proxy overwrites (for example
 * `cf-connecting-ip` or `x-real-ip`) when you have one.
 */
export function resolveClientIp(
  requestHeaders: Pick<Headers, "get">,
  options: { header: string; hops: number }
): string {
  const raw = requestHeaders.get(options.header);
  if (!raw) {
    return "anonymous";
  }
  const parts = raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return "anonymous";
  }
  if (options.header.toLowerCase() !== "x-forwarded-for") {
    // Single-value header set by the proxy itself.
    return parts.at(-1) ?? "anonymous";
  }
  const index = Math.max(parts.length - options.hops, 0);
  return parts[index] ?? "anonymous";
}
