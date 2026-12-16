import { Box, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import { ReactNode, forwardRef } from "react";
import { UiIcon, UiIconName } from "@/components/ui";

/*
 * Building blocks of the board workspaces (analysis and play). A region is a
 * plain heading and its content, parted from the next one by whitespace; a
 * soft Panel from the kit groups content of another kind (the verdict, the
 * engine). No rules under headings, no hairline under every row.
 */

/** One region of the side panel. Space parts regions, never a rule. */
export const PanelBlock = styled("section")({
  minWidth: 0,
});

/** Heading row of a region: the title, then quiet facts, then a control. */
export const BlockHeader = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-xs)",
  minHeight: 32,
  marginBottom: "var(--space-2xs)",
  minWidth: 0,
});

/** Region title: Epilogue 600 at body size, sentence case. */
export function BlockTitle({
  children,
  as = "h2",
  icon,
}: {
  children: ReactNode;
  as?: "h2" | "h3";
  /** A line icon before the title, for recognition. */
  icon?: UiIconName;
}) {
  return (
    <Box
      component={as}
      sx={{
        margin: 0,
        display: "inline-flex",
        alignItems: "center",
        gap: "var(--space-xs)",
        fontFamily: "var(--font-display)",
        fontWeight: "var(--display-weight)",
        fontSize: "var(--text-md)",
        lineHeight: 1.3,
        letterSpacing: "var(--tracking-head)",
        color: "var(--color-ink)",
        whiteSpace: "nowrap",
        "& svg": { color: "var(--color-muted)" },
      }}
    >
      {icon && <UiIcon name={icon} size={17} />}
      {children}
    </Box>
  );
}

/** A quiet fact beside a title: muted, one line, cut with an ellipsis. */
export const BlockNote = styled("span")({
  minWidth: 0,
  fontSize: "var(--text-xs)",
  color: "var(--color-muted)",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
});

const NavButtonRoot = styled("button")({
  position: "relative",
  width: 40,
  height: 40,
  flex: "none",
  display: "grid",
  placeItems: "center",
  padding: 0,
  borderRadius: "var(--radius-control)",
  border: "none",
  background: "var(--color-paper-2)",
  color: "var(--color-ink)",
  cursor: "pointer",
  transition:
    "background-color var(--dur-micro) var(--ease-out), color var(--dur-micro) var(--ease-out), transform var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover:not(:disabled)": { background: "var(--color-paper-3)" },
  },
  "&:active:not(:disabled)": {
    background: "var(--color-paper-3)",
    transform: "translateY(1px)",
  },
  "&:disabled": {
    cursor: "not-allowed",
    color: "var(--color-muted)",
    opacity: 0.6,
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 2,
  },
  "@media (prefers-reduced-motion: reduce)": {
    "&:active:not(:disabled)": { transform: "none" },
  },
  // 44px hit target without changing the look.
  "&::before": { content: '""', position: "absolute", inset: -2 },
});

interface NavButtonProps {
  label: string;
  icon: UiIconName;
  onClick?: () => void;
  disabled?: boolean;
  /** Shortcut shown in the tooltip, e.g. "ArrowLeft". */
  shortcut?: string;
}

const SHORTCUT_NAMES: Record<string, string> = {
  ArrowLeft: "Left arrow",
  ArrowRight: "Right arrow",
  ArrowUp: "Up arrow",
  ArrowDown: "Down arrow",
};

/** 40 px icon button for move navigation: a soft paper square. */
export const NavButton = forwardRef<HTMLButtonElement, NavButtonProps>(
  function NavButton({ label, icon, onClick, disabled, shortcut }, ref) {
    const keyName = shortcut ? (SHORTCUT_NAMES[shortcut] ?? shortcut) : "";
    return (
      <Tooltip title={shortcut ? `${label} (${keyName})` : label}>
        <span style={{ display: "inline-flex" }}>
          <NavButtonRoot
            ref={ref}
            type="button"
            aria-label={label}
            aria-keyshortcuts={shortcut}
            onClick={onClick}
            disabled={disabled}
          >
            <UiIcon name={icon} size={18} />
          </NavButtonRoot>
        </span>
      </Tooltip>
    );
  }
);

/** Skeleton bar for rows that are still loading. */
export const SkeletonBar = styled("span")({
  display: "block",
  height: 10,
  borderRadius: "var(--radius-sm)",
  background: "var(--color-paper-3)",
});
