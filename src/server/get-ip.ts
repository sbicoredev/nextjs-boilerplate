import "server-only";

import { headers } from "next/headers";

import { serverEnv } from "~/env/server";

import { anonymousIdentity, resolveClientIp } from "./resolve-client-ip";

/** Resolve the client IP for the current request using the app's env config. */
export function resolveIp(requestHeaders: Pick<Headers, "get">): string {
  const ip = resolveClientIp(requestHeaders, {
    header: serverEnv.CLIENT_IP_HEADER.toLowerCase(),
    hops: serverEnv.TRUSTED_PROXY_HOPS,
  });
  return ip === "anonymous" ? anonymousIdentity(requestHeaders) : ip;
}

/** Convenience wrapper for call sites (e.g. Server Actions) that only have
 * `next/headers` available. */
export async function getIP(): Promise<string> {
  return resolveIp(await headers());
}
