import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { shell } from "@/theme/tokens";

/** Media query under which the sidebar becomes the icon rail. */
export const RAIL = `@media (max-width: ${shell.railMax}px)`;

export const navItemStyles = {
  position: "relative" as const,
  display: "flex",
  alignItems: "center",
  gap: 12,
  height: 44,
  padding: "0 12px",
  marginBottom: 2,
  borderRadius: "var(--radius-control)",
  color: "var(--color-ink-2)",
  fontSize: "var(--text-sm)",
  fontWeight: 500,
  lineHeight: 1,
  textDecoration: "none",
  whiteSpace: "nowrap" as const,
  border: "none",
  background: "transparent",
  width: "100%",
  cursor: "pointer",
  fontFamily: "inherit",
  transition:
    "background-color var(--dur-micro) var(--ease-out), color var(--dur-micro) var(--ease-out)",
  "& svg": { flex: "none", color: "var(--color-muted)" },
  "@media (hover: hover)": {
    "&:hover": {
      background: "var(--color-paper-3)",
      color: "var(--color-ink)",
      "& svg": { color: "var(--color-ink-2)" },
    },
    "&[aria-current='page']:hover": {
      background: "var(--color-accent)",
      color: "var(--color-accent-ink)",
      "& svg": { color: "var(--color-accent-ink)" },
    },
  },
  "&:active": { background: "var(--color-rule-2)" },
  "&[aria-current='page']:active": { background: "var(--color-accent)" },
  // The current page: the solid green pill, as in the mobile tab bar.
  "&[aria-current='page']": {
    background: "var(--color-accent)",
    color: "var(--color-accent-ink)",
    fontWeight: 700,
    boxShadow: "0 2px 0 0 var(--color-accent-edge)",
    "& svg": { color: "var(--color-accent-ink)" },
  },
};

/* Rail shape: a 40px square, the label in a tooltip (hover waits, focus shows at once). */
const railItem = {
  width: 44,
  height: 44,
  padding: 0,
  justifyContent: "center",
  "& > .nav-label": { display: "none" },
  "&::after": {
    content: "attr(data-label)",
    position: "absolute",
    left: "calc(100% + 10px)",
    top: "50%",
    transform: "translateY(-50%)",
    padding: "5px 8px",
    borderRadius: "var(--radius-sm)",
    background: "var(--color-ink)",
    color: "var(--color-paper)",
    fontSize: "var(--text-xs)",
    fontWeight: 600,
    whiteSpace: "nowrap",
    opacity: 0,
    pointerEvents: "none",
    transition: "opacity var(--dur-micro) var(--ease-out)",
    zIndex: "var(--z-tooltip)",
  },
  "&:hover::after": { opacity: 1, transitionDelay: "800ms" },
  "&:focus-visible::after": { opacity: 1, transitionDelay: "0ms" },
};

export const NavItemLink = styled(NextLink)({
  ...navItemStyles,
  ['[data-collapsed="true"] &']: railItem,
  [RAIL]: { "[data-shell-nav] &": railItem },
});

export const NavItemButton = styled("button")({
  ...navItemStyles,
  ['[data-collapsed="true"] &']: railItem,
  [RAIL]: { "[data-shell-nav] &": railItem },
});

const iconBtn = {
  position: "relative" as const,
  display: "inline-grid",
  placeItems: "center",
  width: 44,
  height: 44,
  padding: 0,
  border: "none",
  borderRadius: "var(--radius-control)",
  background: "transparent",
  color: "var(--color-ink-2)",
  cursor: "pointer",
  textDecoration: "none",
  "@media (hover: hover)": {
    "&:hover": {
      background: "var(--color-paper-2)",
      color: "var(--color-ink)",
    },
  },
  "&:active": { background: "var(--color-paper-3)" },
  WebkitTapHighlightColor: "transparent",
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: -2,
  },
  // The current page: an accent icon with a short bar under it, not a filled
  // square that reads as a stuck pressed or focus state.
  "&[aria-current='page']": {
    color: "var(--color-accent)",
    background: "transparent",
    "&::after": {
      content: '""',
      position: "absolute",
      left: "50%",
      bottom: 5,
      width: 16,
      height: 3,
      marginLeft: -8,
      borderRadius: "var(--radius-pill)",
      background: "var(--color-accent)",
    },
  },
};

/** 44px square icon button for the mobile top bar. */
export const IconBtn = styled("button")(iconBtn);
export const IconLink = styled(NextLink)(iconBtn);
