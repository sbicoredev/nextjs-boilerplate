import { describe, expect, it } from "vitest";

// Import from the pure module path only: get-ip.ts itself pulls in
// `server-only`, which can't load outside a Next.js server bundle.
import { anonymousIdentity, resolveClientIp } from "./resolve-client-ip";

const h = (value?: string) => ({
  get: (name: string) => (name === "x-forwarded-for" ? (value ?? null) : null),
});

describe("resolveClientIp", () => {
  const opts = { header: "x-forwarded-for", hops: 1 };

  it("returns the single address when one proxy appended it", () => {
    expect(resolveClientIp(h("203.0.113.7"), opts)).toBe("203.0.113.7");
  });

  it("ignores client-supplied entries to the left of the trusted hop", () => {
    expect(resolveClientIp(h("1.1.1.1, 203.0.113.7"), opts)).toBe(
      "203.0.113.7"
    );
  });

  it("counts hops from the right", () => {
    expect(
      resolveClientIp(h("1.1.1.1, 203.0.113.7, 10.0.0.2"), {
        ...opts,
        hops: 2,
      })
    ).toBe("203.0.113.7");
  });

  it("never indexes below the first entry when hops exceed the chain", () => {
    expect(resolveClientIp(h("203.0.113.7"), { ...opts, hops: 5 })).toBe(
      "203.0.113.7"
    );
  });

  it("falls back to 'anonymous' when the header is missing or empty", () => {
    expect(resolveClientIp(h(), opts)).toBe("anonymous");
    expect(resolveClientIp(h(" , "), opts)).toBe("anonymous");
  });

  it("uses single-value proxy headers as-is", () => {
    const headers = {
      get: (n: string) => (n === "cf-connecting-ip" ? "198.51.100.9" : null),
    };
    expect(
      resolveClientIp(headers, { header: "cf-connecting-ip", hops: 1 })
    ).toBe("198.51.100.9");
  });
});

describe("anonymousIdentity", () => {
  const headers = (init: Record<string, string>) => new Headers(init);

  it("is stable for the same client headers", () => {
    const init = { "user-agent": "UA/1", "accept-language": "en" };
    expect(anonymousIdentity(headers(init))).toBe(
      anonymousIdentity(headers(init))
    );
  });

  it("spreads different clients across buckets instead of one shared bucket", () => {
    const ids = new Set(
      ["Chrome/120", "Firefox/121", "Safari/17", "curl/8", "bot/1"].map((ua) =>
        anonymousIdentity(headers({ "user-agent": ua }))
      )
    );
    expect(ids.size).toBe(5);
  });

  it("is prefixed so it can't collide with a real IP, and copes with no headers", () => {
    expect(anonymousIdentity(headers({}))).toMatch(/^anonymous:[0-9a-f]+$/u);
  });
});
