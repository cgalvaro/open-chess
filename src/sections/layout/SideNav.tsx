import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { UiIcon } from "@/components/ui";
import { shell } from "@/theme/tokens";
import { isItemActive, NAV_GROUPS, NavItem, SETTINGS_ITEM } from "./navConfig";
import { NavItemLink, RAIL } from "./navItem";
import { BrandMark } from "./BrandMark";
import { ThemeToggle } from "./ThemeToggle";
import { StatusLine } from "./StatusLine";

/*
 * One component draws both the sidebar and the icon rail. The rail applies on
 * board workspaces (data-collapsed) and from 60rem to 75rem, through CSS only,
 * so the server render already has the right shape.
 */
const collapsed = '&[data-collapsed="true"]';

const railAside = {
  width: shell.railWidth,
  padding: "var(--space-md) 12px",
  alignItems: "center",
  overflow: "visible",
};

const Aside = styled("aside")({
  position: "sticky",
  top: 0,
  height: "100dvh",
  width: shell.sidebarWidth,
  flex: "none",
  display: "flex",
  flexDirection: "column",
  padding: "var(--space-lg) var(--space-sm) var(--space-md)",
  background: "var(--color-paper-2)",
  overflowY: "auto",
  overflowX: "hidden",
  zIndex: "var(--z-sticky)",
  [`@media (max-width: ${shell.mobileMax}px)`]: { display: "none" },
  [collapsed]: railAside,
  [RAIL]: railAside,
});

/* Pieces that only show in the full sidebar, or only in the rail. */
const fullOnly = {
  ['[data-collapsed="true"] &']: { display: "none" },
  [RAIL]: { display: "none" },
};
const railOnly = {
  display: "none",
  ['[data-collapsed="true"] &']: { display: "grid" },
  [RAIL]: { display: "grid" },
};

const Brand = styled(NextLink)({
  display: "flex",
  alignItems: "center",
  gap: 10,
  height: 40,
  padding: "0 10px",
  marginBottom: "var(--space-xl)",
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-lg)",
  fontWeight: 600,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
  textDecoration: "none",
  borderRadius: "var(--radius-control)",
  ...fullOnly,
});

const Monogram = styled(NextLink)({
  ...railOnly,
  placeItems: "center",
  width: 44,
  height: 44,
  marginBottom: "var(--space-xl)",
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-md)",
  fontWeight: 600,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
  textDecoration: "none",
  borderRadius: "var(--radius-control)",
});

const Group = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: 2,
  width: "100%",
  // Groups are parted by space alone.
  "& + &": { marginTop: "var(--space-lg)" },
  ['[data-collapsed="true"] &']: { alignItems: "center" },
  [RAIL]: { alignItems: "center" },
});

const Foot = styled("div")({
  marginTop: "auto",
  paddingTop: "var(--space-lg)",
  display: "flex",
  flexDirection: "column",
  gap: 2,
  width: "100%",
  ['[data-collapsed="true"] &']: { alignItems: "center" },
  [RAIL]: { alignItems: "center" },
});

function Item({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isItemActive(item, pathname);
  return (
    <NavItemLink
      href={item.href}
      aria-current={active ? "page" : undefined}
      data-label={item.label}
      aria-label={item.label}
    >
      <UiIcon name={item.icon} size={18} />
      <span className="nav-label">{item.label}</span>
    </NavItemLink>
  );
}

export interface SideNavProps {
  pathname: string;
  /** Force the icon rail (board workspaces). */
  collapsed: boolean;
}

export function SideNav({ pathname, collapsed: isCollapsed }: SideNavProps) {
  return (
    <Aside
      data-shell-nav
      data-collapsed={isCollapsed ? "true" : "false"}
      aria-label="Main"
    >
      <Brand href="/" aria-label="Open Chess, home">
        <BrandMark />
        Open Chess
      </Brand>
      <Monogram href="/" aria-label="Open Chess, home">
        <BrandMark size={26} />
      </Monogram>

      <nav aria-label="Sections" style={{ display: "contents" }}>
        {NAV_GROUPS.map((group) => (
          <Group key={group.label} role="group" aria-label={group.label}>
            {group.items.map((item) => (
              <Item key={item.href} item={item} pathname={pathname} />
            ))}
          </Group>
        ))}
      </nav>

      <Foot>
        <Item item={SETTINGS_ITEM} pathname={pathname} />
        <ThemeToggle />
        <StatusLine />
      </Foot>
    </Aside>
  );
}
