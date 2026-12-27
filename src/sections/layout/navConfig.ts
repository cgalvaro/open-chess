import { UiIconName } from "@/components/ui";

/** A page inside a place of the menu. */
export interface NavTab {
  label: string;
  href: string;
  /** What the page is for, in a few words. */
  hint: string;
}

export interface NavItem {
  label: string;
  href: string;
  icon: UiIconName;
  /** Routes that light this item up, besides href itself. */
  matches?: string[];
  /** What it is for, in a few words: shown under More on phones. */
  hint?: string;
  /** The pages it holds; the first one is where it opens. */
  tabs?: NavTab[];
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
      {
        label: "My games",
        href: "/games",
        icon: "games",
        hint: "Your games and what they teach you",
        tabs: [
          { label: "Games", href: "/games", hint: "Every game you saved" },
          { label: "Coach", href: "/coach", hint: "The errors you repeat" },
        ],
      },
      {
        label: "Openings",
        href: "/repertoire",
        icon: "explorer",
        hint: "Your lines and what others play",
        tabs: [
          {
            label: "Repertoire",
            href: "/repertoire",
            hint: "The lines you train",
          },
          {
            label: "Explorer",
            href: "/explorer",
            hint: "What others play in any position",
          },
        ],
      },
      {
        label: "Analysis",
        href: "/analysis",
        icon: "analysis",
        hint: "A free board with the engine",
      },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = {
  label: "Settings",
  href: "/settings",
  icon: "settings",
  hint: "Board, sound, accounts and data",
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
  pathname === item.href ||
  (item.matches ?? []).includes(pathname) ||
  (item.tabs ?? []).some((tab) => tab.href === pathname);

/** The place with tabs that holds this page, if any. */
export const sectionOf = (pathname: string): NavItem | undefined =>
  NAV_GROUPS.flatMap((g) => g.items).find((item) =>
    item.tabs?.some((tab) => tab.href === pathname)
  );

/** Section name for the compact mobile top bar and document titles. */
export const sectionLabel = (pathname: string): string => {
  for (const item of [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM]) {
    if (isItemActive(item, pathname)) return item.label;
  }
  return "";
};
