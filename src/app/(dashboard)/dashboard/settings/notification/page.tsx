import type { Metadata } from "next";

import { getPreferences } from "~/features/notification/server/notification-service";
import { NotificationSettings } from "~/features/settings";
import { requireUser } from "~/server/auth/guards";

export const metadata: Metadata = {
  title: "Notification",
};

export default async function NotificationSettingsPage() {
  const user = await requireUser();
  const preferences = await getPreferences(user.id);

  return (
    <div className="faded-bottom h-full w-full overflow-y-auto scroll-smooth pe-4 pb-12">
      <div className="-mx-1 px-1.5 lg:max-w-xl">
        <NotificationSettings defaultValues={preferences} />
      </div>
    </div>
  );
}
