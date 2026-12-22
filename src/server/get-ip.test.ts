// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import {
  CLIENT_IP_FOR_AUTH_HEADER,
  getAuthHeaders,
  getIP,
  resolveIp,
  withClientIp,
} from "./get-ip";

const mocks = vi.hoisted(() => ({
  env: { CLIENT_IP_HEADER: "X-Forwarded-For", TRUSTED_PROXY_HOPS: 2 },
  headers: new Headers(),
}));

vi.mock("~/env/server", () => ({ serverEnv: mocks.env }));
vi.mock("next/headers", () => ({ headers: async () => mocks.headers }));

const forwarded = (value: string, extra: Record<string, string> = {}) =>
  new Headers({ "x-forwarded-for": value, ...extra });

describe("withClientIp", () => {
  it("takes the address the configured number of proxies from the right", () => {
    const copy = withClientIp(forwarded("1.1.1.1, 198.51.100.7, 10.0.0.1"));
    expect(copy.get(CLIENT_IP_FOR_AUTH_HEADER)).toBe("198.51.100.7");
  });

  it("overwrites a value the client sent itself", () => {
    const copy = withClientIp(
      forwarded("198.51.100.7, 10.0.0.1", {
        [CLIENT_IP_FOR_AUTH_HEADER]: "9.9.9.9",
      })
    );
    expect(copy.get(CLIENT_IP_FOR_AUTH_HEADER)).toBe("198.51.100.7");
  });

  it("removes a client-sent value when no address can be resolved", () => {
    const original = new Headers({ [CLIENT_IP_FOR_AUTH_HEADER]: "9.9.9.9" });
    expect(withClientIp(original).has(CLIENT_IP_FOR_AUTH_HEADER)).toBe(false);
    expect(original.get(CLIENT_IP_FOR_AUTH_HEADER)).toBe("9.9.9.9");
  });

  it("does not forward something that isn't an IP address", () => {
    const copy = withClientIp(forwarded("not-an-ip"));
    expect(copy.has(CLIENT_IP_FOR_AUTH_HEADER)).toBe(false);
  });
});

describe("rate limit identity", () => {
  it("is the resolved address", async () => {
    mocks.headers = forwarded("198.51.100.7, 10.0.0.1");
    expect(await getIP()).toBe("198.51.100.7");
    expect((await getAuthHeaders()).get(CLIENT_IP_FOR_AUTH_HEADER)).toBe(
      "198.51.100.7"
    );
  });

  it("falls back to a per-fingerprint bucket", () => {
    expect(resolveIp(new Headers({ "user-agent": "a" }))).toMatch(
      /^anonymous:/u
    );
    expect(resolveIp(new Headers({ "user-agent": "a" }))).not.toBe(
      resolveIp(new Headers({ "user-agent": "b" }))
    );
  });
});
