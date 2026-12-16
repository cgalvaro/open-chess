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
import { ThemeToggle, ThemeToggleIcon } from "./ThemeToggle";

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
    background: "var(--color-paper)",
    boxShadow: "0 -1px 0 var(--color-rule-2)",
  },
});

const tab = {
  position: "relative" as const,
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "center",
  justifyContent: "center",
  gap: 4,
  height: shell.mobileBarHeight,
  border: "none",
  background: "transparent",
  color: "var(--color-muted)",
  fontFamily: "var(--font-body)",
  fontSize: "var(--text-xs)",
  fontWeight: 500,
  textDecoration: "none",
  cursor: "pointer",
  "&:active": { background: "var(--color-paper-2)" },
  "&:focus-visible": {
    outlineOffset: -4,
    borderRadius: "var(--radius-control)",
  },
  // The current tab: the icon sits in a small soft green pill, the label in ink.
  "& .tab-icon": {
    display: "grid",
    placeItems: "center",
    width: 52,
    height: 28,
    borderRadius: "var(--radius-pill)",
  },
  "&[aria-current='page'], &[data-active='true']": {
    color: "var(--color-ink)",
    fontWeight: 600,
    "& .tab-icon": {
      background: "var(--color-accent-soft)",
      color: "var(--color-accent-soft-ink)",
    },
  },
};

const TabLink = styled(NextLink)(tab);
const TabButton = styled("button")(tab);

const Sheet = styled("div")({
  padding:
    "var(--space-xs) var(--space-sm) calc(var(--space-md) + env(safe-area-inset-bottom))",
});

const Handle = styled("div")({
  width: 36,
  height: 4,
  borderRadius: 2,
  background: "var(--color-rule)",
  margin: "0 auto var(--space-sm)",
});

const SheetLink = styled(NextLink)({
  display: "flex",
  alignItems: "center",
  gap: 14,
  height: 48,
  padding: "0 var(--space-sm)",
  borderRadius: "var(--radius-control)",
  color: "var(--color-ink-2)",
  fontSize: "var(--text-md)",
  textDecoration: "none",
  "& svg": { color: "var(--color-muted)" },
  "&:active": { background: "var(--color-paper-2)" },
  "&[aria-current='page']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
    fontWeight: 600,
    "& svg": { color: "var(--color-accent)" },
  },
});

const SheetFoot = styled("div")({
  marginTop: "var(--space-md)",
});

export function MobileTopBar({
  pathname,
  section,
}: {
  pathname: string;
  section: string;
}) {
  return (
    <TopBar>
      <Wordmark href="/" aria-label="Open Chess, home">
        <BrandMark size={20} />
        Open Chess
        {section && pathname !== "/" && <SectionName>{section}</SectionName>}
      </Wordmark>
      <div style={{ display: "flex" }}>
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
              <UiIcon name={item.icon} size={20} />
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
            <UiIcon name="more" size={20} />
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
          {MOBILE_MORE.filter((i) => i !== SETTINGS_ITEM).map((item) => (
            <SheetLink
              key={item.href}
              href={item.href}
              aria-current={isItemActive(item, pathname) ? "page" : undefined}
            >
              <UiIcon name={item.icon} size={20} />
              {item.label}
            </SheetLink>
          ))}
          <SheetFoot>
            <SheetLink
              href={SETTINGS_ITEM.href}
              aria-current={
                isItemActive(SETTINGS_ITEM, pathname) ? "page" : undefined
              }
            >
              <UiIcon name={SETTINGS_ITEM.icon} size={20} />
              {SETTINGS_ITEM.label}
            </SheetLink>
            <ThemeToggle />
            <StatusLine />
          </SheetFoot>
        </Sheet>
      </Drawer>
    </>
  );
}
