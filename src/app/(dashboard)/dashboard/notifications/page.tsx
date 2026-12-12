import type { Metadata } from "next";

import { Container } from "~/components/container";
import { Notifications } from "~/features/notification";

export const metadata: Metadata = {
  title: "Notifications | Dashboard",
};

export default function NotificationsPage() {
  return (
    <Container>
      <div className="mb-4 space-y-1">
        <h3 className="text-lg font-medium">Notifications</h3>
        <p className="text-muted-foreground">All Notifications</p>
      </div>
      <Notifications />
    </Container>
  );
}
