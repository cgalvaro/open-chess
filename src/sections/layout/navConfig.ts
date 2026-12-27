import { UiIconName } from "@/components/ui";

export interface NavItem {
  label: string;
  href: string;
  icon: UiIconName;
  /** Routes that light this item up, besides href itself. */
  matches?: string[];
}

export interface NavGroup {
  /** Accessible name of the group. Not shown: groups are parted by space. */
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Train",
    items: [
      { label: "Home", href: "/", icon: "home" },
      { label: "Play", href: "/play", icon: "ladder", matches: ["/play/game"] },
      { label: "Puzzles", href: "/puzzles", icon: "puzzle" },
      {
        label: "Learn",
        href: "/learn",
        icon: "learn",
        matches: ["/learn/lesson"],
      },
    ],
  },
  {
    label: "Study",
    items: [
      { label: "Coach", href: "/coach", icon: "target" },
      { label: "Repertoire", href: "/repertoire", icon: "book" },
      { label: "Analysis", href: "/analysis", icon: "analysis" },
      { label: "Explorer", href: "/explorer", icon: "explorer" },
      { label: "Games", href: "/games", icon: "games" },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = {
  label: "Settings",
  href: "/settings",
  icon: "settings",
};

/** Bottom tab bar under 60rem. "More" opens a sheet with the Study group and Settings. */
export const MOBILE_PRIMARY: NavItem[] = NAV_GROUPS[0].items;
export const MOBILE_MORE: NavItem[] = [...NAV_GROUPS[1].items, SETTINGS_ITEM];

/** Routes with a big board: the sidebar collapses to the icon rail to give it room. Every route in the nav is a real screen. */
export const WORKSPACE_ROUTES = [
  "/analysis",
  "/explorer",
  "/play/game",
  "/puzzles",
  "/learn/lesson",
];

export const isWorkspaceRoute = (pathname: string) =>
  WORKSPACE_ROUTES.includes(pathname);

export const isItemActive = (item: NavItem, pathname: string) =>
  pathname === item.href || (item.matches ?? []).includes(pathname);

/** Section name for the compact mobile top bar and document titles. */
export const sectionLabel = (pathname: string): string => {
  for (const item of [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM]) {
    if (isItemActive(item, pathname)) return item.label;
  }
  return "";
};
