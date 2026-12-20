import "server-only";

import { siteConfig } from "~/configs/site-config";
import { reportError } from "~/lib/error-reporter";

import { createNotification } from "./notification-service";

/**
 * First notification for every new account (it also exercises the whole
 * notification pipeline). Never throws: it must not block or fail sign-up.
 */
export async function sendWelcomeNotification(userId: string) {
  try {
    await createNotification(userId, {
      title: `Welcome to ${siteConfig.name}`,
      body: "Your account is ready. Review your security and notification settings to get started.",
      actions: [
        {
          id: "security",
          label: "Security settings",
          href: "/dashboard/settings/security",
          style: "primary",
        },
      ],
    });
  } catch (error) {
    reportError(error, { scope: "welcome-notification" });
  }
}
