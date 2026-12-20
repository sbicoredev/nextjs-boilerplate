import Link from "next/link";

import { FieldDescription } from "~/components/ui/field";
import { siteConfig } from "~/configs/site-config";

/**
 * Consent line under the sign-in / sign-up cards. Terms and Privacy render as
 * links only when `siteConfig.legal` has URLs; otherwise plain text, so a fresh
 * fork never ships dead `href="#"` links. Fill them in before launch.
 */
export function LegalNotice() {
  const { terms, privacy } = siteConfig.legal;
  const label = (text: string, href: string) =>
    href ? <Link href={href}>{text}</Link> : text;

  return (
    <FieldDescription className="px-6 text-center">
      By clicking continue, you agree to our {label("Terms of Service", terms)}{" "}
      and {label("Privacy Policy", privacy)}.
    </FieldDescription>
  );
}
