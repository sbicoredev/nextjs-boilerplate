import "server-only";

import type { Metadata } from "next";

import { authorXHandle, siteConfig } from "~/configs/site-config";

type Props = {
  title?: string;
  description?: string;
  image?: string;
  video?: string;
  canonicalUrl?: string;
} & Metadata;

export function constructMetadata({
  title = siteConfig.name,
  description = siteConfig.description,
  image = `${siteConfig.url}/opengraph-image.png`,
  video,
  canonicalUrl,
  // Pulled out of `rest` so the final `...rest` spread can't replace the
  // merged defaults below with the caller's partial object.
  openGraph,
  twitter,
  ...rest
}: Props): Metadata {
  const shareImage = {
    url: image,
    width: 1200,
    height: 630,
    alt: siteConfig.name,
  };
  return {
    title: { default: title, template: `%s - ${title}` },
    description,
    keywords: [...siteConfig.keywords],
    authors: {
      name: siteConfig.author.name,
      url: siteConfig.author.github,
    },
    creator: siteConfig.author.name,
    icons: {
      icon: [
        { url: "/favicon.ico", type: "image/x-icon", sizes: "32x32" },
        { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      ],
      apple: { url: "/apple-icon.png", type: "image/png", sizes: "180x180" },
    },
    metadataBase: new URL(siteConfig.url),
    alternates: {
      // types: {
      //   "application/rss+xml": `${siteConfig.url}/rss.xml`,
      // },
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      title,
      description,
      siteName: siteConfig.name,
      url: siteConfig.url,
      images: [shareImage],
      ...(video && { videos: video }),
      ...openGraph,
    },
    twitter: {
      title,
      description,
      // Handles, not URLs. `site` is omitted until you set social.x.
      ...(siteConfig.social.x ? { site: `@${siteConfig.social.x}` } : {}),
      creator: `@${authorXHandle}`,
      card: "summary_large_image",
      // Same 1200x630 asset as Open Graph; there is no separate twitter image.
      images: [shareImage],
      ...(video && { player: video }),
      ...twitter,
    },
    ...rest,
  };
}
