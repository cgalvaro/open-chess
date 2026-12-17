import Drawer from "@mui/material/Drawer";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useEffect, useState } from "react";
import { UiIcon } from "@/components/ui";
import { shell } from "@/theme/tokens";
import {
  isItemActive,
  MOBILE_MORE,
  MOBILE_PRIMARY,
  SETTINGS_ITEM,
} from "./navConfig";
import { IconLink } from "./navItem";
import { BrandMark } from "./BrandMark";
import { StatusLine } from "./StatusLine";
import { useShellStatus } from "./useShellStatus";
import { THEME_MODE_LABELS, useThemeMode } from "@/theme";
import { ThemeToggleIcon } from "./ThemeToggle";

const MOBILE = `@media (max-width: ${shell.mobileMax}px)`;

const TopBar = styled("header")({
  display: "none",
  [MOBILE]: {
    position: "sticky",
    top: 0,
    zIndex: "var(--z-sticky-nav)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    height: shell.mobileTopBarHeight,
    padding: "0 var(--space-2xs) 0 var(--space-md)",
    background: "var(--color-paper)",
    boxShadow: "0 1px 0 var(--color-rule-2)",
  },
});

const Wordmark = styled(NextLink)({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-xs)",
  minWidth: 0,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-md)",
  fontWeight: 600,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
  textDecoration: "none",
  borderRadius: "var(--radius-sm)",
  whiteSpace: "nowrap",
  position: "relative",
  // A 44px hit target around the 25px wordmark.
  "&::after": { content: '""', position: "absolute", inset: "-10px -4px" },
});

const OfflinePill = styled("span")({
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  height: 26,
  padding: "0 10px",
  marginRight: "var(--space-2xs)",
  borderRadius: "var(--radius-pill)",
  background: "var(--color-paper-3)",
  color: "var(--color-warning)",
  fontSize: "var(--text-xs)",
  fontWeight: 700,
  whiteSpace: "nowrap",
});

const SectionName = styled("span")({
  fontFamily: "var(--font-body)",
  fontSize: "var(--text-sm)",
  fontWeight: 400,
  letterSpacing: 0,
  color: "var(--color-muted)",
});

const Bar = styled("nav")({
  display: "none",
  [MOBILE]: {
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
    position: "fixed",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: "var(--z-sticky-nav)",
    height: `calc(${shell.mobileBarHeight}px + env(safe-area-inset-bottom))`,
    paddingBottom: "env(safe-area-inset-bottom)",
    paddingLeft: "env(safe-area-inset-left)",
    paddingRight: "env(safe-area-inset-right)",
    background: "var(--color-surface)",
    boxShadow: "0 -1px 0 var(--color-rule)",
  },
});

const tab = {
  position: "relative" as const,
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "center",
  justifyContent: "center",
  gap: 3,
  height: shell.mobileBarHeight,
  border: "none",
  background: "transparent",
  color: "var(--color-muted)",
  fontFamily: "var(--font-body)",
  fontSize: "0.75rem",
  fontWeight: 600,
  lineHeight: 1.2,
  textDecoration: "none",
  cursor: "pointer",
  "&:focus-visible": {
    outlineOffset: -4,
    borderRadius: "var(--radius-control)",
  },
  "& .tab-icon": {
    display: "grid",
    placeItems: "center",
    width: 56,
    height: 32,
    borderRadius: "var(--radius-pill)",
    transition: "transform var(--dur-micro) var(--ease-out)",
  },
  "&:active .tab-icon": {
    background: "var(--color-paper-3)",
    transform: "scale(0.94)",
  },
  // The indicator: a short green bar on the top edge of the current tab.
  "&::before": {
    content: '""',
    position: "absolute",
    top: 0,
    left: "50%",
    width: 32,
    height: 3,
    marginLeft: -16,
    borderRadius: "0 0 3px 3px",
    background: "var(--color-accent)",
    transform: "scaleX(0)",
    transition: "transform var(--dur-short) var(--ease-out)",
  },
  // The current tab: the icon filled in a solid green pill, the label in ink at 700.
  "&[aria-current='page'], &[data-active='true']": {
    color: "var(--color-ink)",
    fontWeight: 700,
    "&::before": { transform: "scaleX(1)" },
    "& .tab-icon": {
      background: "var(--color-accent)",
      color: "var(--color-accent-ink)",
      boxShadow: "0 2px 0 0 var(--color-accent-edge)",
    },
    "& .tab-icon svg": { strokeWidth: 2.2 },
  },
  "@media (prefers-reduced-motion: reduce)": {
    "& .tab-icon, &::before": { transition: "none" },
    "&:active .tab-icon": { transform: "none" },
  },
};

const TabLink = styled(NextLink)(tab);
const TabButton = styled("button")(tab);

const Sheet = styled("div")({
  padding:
    "var(--space-xs) var(--space-md) calc(var(--space-md) + env(safe-area-inset-bottom))",
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-sm)",
});

const Handle = styled("div")({
  width: 36,
  height: 4,
  borderRadius: 2,
  background: "var(--color-rule)",
  margin: "0 auto var(--space-xs)",
});

const SheetTitle = styled("h2")({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-lg)",
  fontWeight: 600,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
});

/* A raised row: the kit's card recipe at 56 px, with its edge reserved. */
const sheetRow = {
  display: "flex",
  alignItems: "center",
  gap: 14,
  width: "100%",
  minHeight: 56,
  padding: "0 var(--space-md)",
  marginBottom: "var(--edge-card)",
  border: "none",
  borderRadius: "var(--radius-card)",
  background: "var(--color-surface)",
  boxShadow: "var(--elev-raised)",
  color: "var(--color-ink)",
  fontFamily: "inherit",
  fontSize: "var(--text-md)",
  fontWeight: 600,
  textAlign: "left" as const,
  textDecoration: "none",
  cursor: "pointer",
  transition: "transform var(--dur-micro) var(--ease-out)",
  "& .row-icon": {
    display: "grid",
    placeItems: "center",
    flex: "none",
    width: 36,
    height: 36,
    borderRadius: "var(--radius-control)",
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
  },
  "& .row-end": { marginLeft: "auto", color: "var(--color-muted)" },
  "&:active": { transform: "translateY(var(--edge-press))" },
  "&[aria-current='page']": {
    "& .row-icon": {
      background: "var(--color-accent)",
      color: "var(--color-accent-ink)",
    },
    "& .row-end": { color: "var(--color-accent-soft-ink)" },
  },
  "@media (prefers-reduced-motion: reduce)": {
    transition: "none",
    "&:active": { transform: "none" },
  },
};

const SheetLink = styled(NextLink)(sheetRow);
const SheetButton = styled("button")(sheetRow);

const SheetFoot = styled("div")({
  marginTop: "var(--space-xs)",
});

function SheetModeRow() {
  const { toggleMode } = useThemeMode();
  return (
    <SheetButton
      type="button"
      onClick={toggleMode}
      aria-label="Switch between light and dark mode"
    >
      <span className="row-icon">
        <span className="only-dark" style={{ display: "contents" }}>
          <UiIcon name="sun" size={20} />
        </span>
        <span className="only-light" style={{ display: "contents" }}>
          <UiIcon name="moon" size={20} />
        </span>
      </span>
      <span className="only-dark">{THEME_MODE_LABELS.light} mode</span>
      <span className="only-light">{THEME_MODE_LABELS.dark} mode</span>
    </SheetButton>
  );
}

function SheetItem({
  item,
  pathname,
}: {
  item: (typeof MOBILE_MORE)[number];
  pathname: string;
}) {
  return (
    <SheetLink
      href={item.href}
      aria-current={isItemActive(item, pathname) ? "page" : undefined}
    >
      <span className="row-icon">
        <UiIcon name={item.icon} size={20} />
      </span>
      {item.label}
      <UiIcon name="chevronRight" size={18} className="row-end" />
    </SheetLink>
  );
}

export function MobileTopBar({
  pathname,
  section,
}: {
  pathname: string;
  section: string;
}) {
  const { online } = useShellStatus();
  return (
    <TopBar>
      <Wordmark href="/" aria-label="Open Chess, home">
        <BrandMark size={20} />
        Open Chess
        {section && pathname !== "/" && <SectionName>{section}</SectionName>}
      </Wordmark>
      <div style={{ display: "flex", alignItems: "center" }}>
        {!online && (
          <OfflinePill role="status">
            <UiIcon name="offline" size={14} />
            Offline
          </OfflinePill>
        )}
        <ThemeToggleIcon />
        <IconLink
          href={SETTINGS_ITEM.href}
          aria-label="Settings"
          aria-current={pathname === SETTINGS_ITEM.href ? "page" : undefined}
        >
          <UiIcon name="settings" size={20} />
        </IconLink>
      </div>
    </TopBar>
  );
}

export function MobileBottomBar({ pathname }: { pathname: string }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MOBILE_MORE.some((i) => isItemActive(i, pathname));

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  return (
    <>
      <Bar aria-label="Main">
        {MOBILE_PRIMARY.map((item) => (
          <TabLink
            key={item.href}
            href={item.href}
            aria-current={isItemActive(item, pathname) ? "page" : undefined}
          >
            <span className="tab-icon">
              <UiIcon name={item.icon} size={24} strokeWidth={1.8} />
            </span>
            {item.label}
          </TabLink>
        ))}
        <TabButton
          type="button"
          data-active={moreActive ? "true" : "false"}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
        >
          <span className="tab-icon">
            <UiIcon name="more" size={24} strokeWidth={1.8} />
          </span>
          More
        </TabButton>
      </Bar>

      <Drawer
        anchor="bottom"
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        slotProps={{
          paper: {
            sx: {
              borderRadius: "var(--radius-panel) var(--radius-panel) 0 0",
              backgroundColor: "var(--color-paper)",
            },
          },
        }}
      >
        <Sheet role="navigation" aria-label="More">
          <Handle aria-hidden />
          <SheetTitle>More</SheetTitle>
          {MOBILE_MORE.map((item) => (
            <SheetItem key={item.href} item={item} pathname={pathname} />
          ))}
          <SheetModeRow />
          <SheetFoot>
            <StatusLine />
          </SheetFoot>
        </Sheet>
      </Drawer>
    </>
  );
}
