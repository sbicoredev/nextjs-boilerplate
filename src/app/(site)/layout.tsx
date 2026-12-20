import { PublicHtml } from "~/components/public-html";

/**
 * No `cookies()`/`headers()`/session read here (see `src/app/layout.tsx` for
 * why that matters), so these pages stay eligible for static rendering.
 */
export default function SiteGroupLayout({ children }: React.PropsWithChildren) {
  return <PublicHtml>{children}</PublicHtml>;
}
