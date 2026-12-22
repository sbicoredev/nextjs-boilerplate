import "server-only";

import { isIP } from "node:net";

import { headers } from "next/headers";

import { serverEnv } from "~/env/server";

import { anonymousIdentity, resolveClientIp } from "./resolve-client-ip";

/**
 * Internal header better-auth reads the client IP from. `withClientIp` always
 * overwrites it, so a value sent by a client is never trusted.
 */
export const CLIENT_IP_FOR_AUTH_HEADER = "x-app-client-ip";

function clientAddress(requestHeaders: Pick<Headers, "get">): string {
  return resolveClientIp(requestHeaders, {
    header: serverEnv.CLIENT_IP_HEADER.toLowerCase(),
    hops: serverEnv.TRUSTED_PROXY_HOPS,
  });
}

/** Identity to rate limit by for the current request. */
export function resolveIp(requestHeaders: Pick<Headers, "get">): string {
  const ip = clientAddress(requestHeaders);
  return ip === "anonymous" ? anonymousIdentity(requestHeaders) : ip;
}

/**
 * Copy of the headers carrying the client IP as this app resolved it, so
 * better-auth and our own limiter can never disagree about who is calling.
 */
export function withClientIp(requestHeaders: Headers): Headers {
  const copy = new Headers(requestHeaders);
  const ip = clientAddress(requestHeaders);
  if (isIP(ip)) {
    copy.set(CLIENT_IP_FOR_AUTH_HEADER, ip);
  } else {
    copy.delete(CLIENT_IP_FOR_AUTH_HEADER);
  }
  return copy;
}

/** Convenience wrapper for call sites (e.g. Server Actions) that only have
 * `next/headers` available. */
export async function getIP(): Promise<string> {
  return resolveIp(await headers());
}

/** The headers to pass to every `auth.api.*` call. */
export async function getAuthHeaders(): Promise<Headers> {
  return withClientIp(await headers());
}
