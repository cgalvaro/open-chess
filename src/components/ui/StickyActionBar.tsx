import { styled } from "@mui/material/styles";
import { ComponentPropsWithoutRef } from "react";
import { shell } from "@/theme/tokens";

const MOBILE = `@media (max-width: ${shell.mobileMax}px)`;

type Placement = "dock" | "inline";

const Bar = styled("div", {
  shouldForwardProp: (p) => p !== "placement",
})<{ placement: Placement }>(({ placement }) => ({
  display: "flex",
  gap: "var(--space-sm)",
  alignItems: "center",
  "& > *": { flex: "1 1 0", minWidth: 0 },
  ...(placement === "dock" && {
    position: "sticky",
    bottom: "var(--space-md)",
    zIndex: "var(--z-sticky)",
    [MOBILE]: {
      // Docked above the bottom tab bar, clear of the home indicator.
      position: "fixed",
      left: 0,
      right: 0,
      bottom: `calc(${shell.mobileBarHeight}px + env(safe-area-inset-bottom))`,
      padding:
        "var(--space-sm) max(var(--space-md), env(safe-area-inset-right)) var(--space-xs) max(var(--space-md), env(safe-area-inset-left))",
      background: "var(--color-paper)",
      boxShadow: "0 -1px 0 0 var(--color-rule-2)",
    },
  }),
  ...(placement === "inline" && {
    padding: "var(--space-sm) var(--space-md) var(--space-xs)",
    background: "var(--color-paper)",
    borderRadius: "var(--radius-card)",
    boxShadow: "0 0 0 1px var(--color-rule-2)",
  }),
}));

/** Keeps the page's last content clear of the fixed bar on phones. */
const Spacer = styled("div")({
  display: "none",
  [MOBILE]: { display: "block", height: 88 },
});

export interface StickyActionBarProps extends ComponentPropsWithoutRef<"div"> {
  /**
   * dock (default): fixed above the bottom tab bar on phones, sticky at the
   * foot of the content on wider screens. inline: in the flow (previews).
   */
  placement?: Placement;
  /** Accessible name of the action region. Default "Main action". */
  label?: string;
}

/**
 * The home of a screen's main action (a hero Button such as Play): docked at
 * the bottom of the screen within thumb reach, above the mobile tab bar and
 * the safe-area inset. One per screen; up to two buttons, split evenly.
 */
export function StickyActionBar({
  placement = "dock",
  label = "Main action",
  ...rest
}: StickyActionBarProps) {
  return (
    <>
      {placement === "dock" && <Spacer aria-hidden />}
      <Bar
        role="region"
        aria-label={label}
        placement={placement}
        data-docked={placement === "dock" ? "" : undefined}
        {...rest}
      />
    </>
  );
}
