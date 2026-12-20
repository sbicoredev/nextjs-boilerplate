import { describe, expect, it } from "vitest";

import { siteConfig } from "~/configs/site-config";

import { constructMetadata } from "./construct-metadata";

describe("constructMetadata", () => {
  it("uses the site defaults", () => {
    const meta = constructMetadata({});
    expect(meta.title).toEqual({
      default: siteConfig.name,
      template: `%s - ${siteConfig.name}`,
    });
    expect(meta.keywords).toEqual([...siteConfig.keywords]);
    expect(meta.openGraph?.siteName).toBe(siteConfig.name);
  });

  it("merges a caller's openGraph/twitter into the defaults instead of replacing them", () => {
    // Regression: a trailing `...rest` used to overwrite the merged objects.
    const meta = constructMetadata({
      openGraph: { title: "Custom OG" },
      twitter: { description: "Custom tw" },
    });
    expect(meta.openGraph).toMatchObject({
      title: "Custom OG",
      siteName: siteConfig.name,
      type: "website",
    });
    expect(meta.twitter).toMatchObject({
      description: "Custom tw",
      card: "summary_large_image",
    });
  });

  it("uses a custom share image for Open Graph and Twitter, without leaking an `image` key", () => {
    const meta = constructMetadata({ image: "https://cdn.test/a.png" });
    expect(meta.openGraph?.images).toEqual([
      expect.objectContaining({ url: "https://cdn.test/a.png" }),
    ]);
    expect(meta.twitter?.images).toEqual([
      expect.objectContaining({ url: "https://cdn.test/a.png" }),
    ]);
    expect(meta).not.toHaveProperty("image");
  });

  it("twitter handles are handles, not URLs, and `site` is omitted until configured", () => {
    const meta = constructMetadata({});
    expect(meta.twitter?.creator).toMatch(/^@[\w.]+$/u);
    expect(meta.twitter?.creator).not.toContain("http");
    if (siteConfig.social.x) {
      expect(meta.twitter?.site).toBe(`@${siteConfig.social.x}`);
    } else {
      expect(meta.twitter).not.toHaveProperty("site");
    }
  });

  it("sets the canonical URL only when given", () => {
    expect(constructMetadata({}).alternates?.canonical).toBeUndefined();
    expect(
      constructMetadata({ canonicalUrl: "https://x.test/p" }).alternates
        ?.canonical
    ).toBe("https://x.test/p");
  });
});
