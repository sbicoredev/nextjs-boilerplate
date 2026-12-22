import { dashboardNav } from "~/configs/dashboard-config";

/** The navigation a user may see: admin pages are listed for admins only. */
export const visibleNav = (role: string | null | undefined) =>
  dashboardNav.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => role === "admin" || !("adminOnly" in item && item.adminOnly)
    ),
  }));
