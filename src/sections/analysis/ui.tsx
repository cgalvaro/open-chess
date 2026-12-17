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

const NavButtonRoot = styled("button", {
  shouldForwardProp: (p) => p !== "fill" && p !== "tone",
})<{ fill: boolean; tone: "plain" | "accent" }>(({ fill, tone }) => ({
  position: "relative",
  width: fill ? "100%" : 44,
  minWidth: 0,
  height: 44,
  flex: "none",
  display: "grid",
  placeItems: "center",
  padding: 0,
  borderRadius: "var(--radius-control)",
  border: "1px solid var(--color-rule)",
  background:
    tone === "accent" ? "var(--color-accent-soft)" : "var(--color-surface)",
  color:
    tone === "accent" ? "var(--color-accent-soft-ink)" : "var(--color-ink)",
  // A raised key on its solid lower edge, like every kit button.
  boxShadow:
    tone === "accent"
      ? "0 var(--edge-button) 0 0 var(--color-accent-soft-edge)"
      : "0 var(--edge-button) 0 0 var(--color-edge)",
  marginBottom: "var(--edge-button)",
  cursor: "pointer",
  transition:
    "background-color var(--dur-micro) var(--ease-out), transform var(--dur-micro) var(--ease-out), box-shadow var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover:not(:disabled)": { background: "var(--color-paper-2)" },
  },
  "&:active:not(:disabled)": {
    background: "var(--color-paper-2)",
    transform: "translateY(var(--edge-press))",
    boxShadow:
      tone === "accent"
        ? "0 calc(var(--edge-button) - var(--edge-press)) 0 0 var(--color-accent-soft-edge)"
        : "0 calc(var(--edge-button) - var(--edge-press)) 0 0 var(--color-edge)",
  },
  "&:disabled": {
    cursor: "not-allowed",
    color: tone === "accent" ? undefined : "var(--color-muted)",
    background: tone === "accent" ? undefined : "var(--color-paper-2)",
    boxShadow: tone === "accent" ? undefined : "none",
    transform: tone === "accent" ? undefined : "translateY(var(--edge-press))",
    opacity: tone === "accent" ? 1 : 0.7,
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 2,
  },
  "@media (prefers-reduced-motion: reduce)": {
    transition: "none",
    "&:active:not(:disabled)": { transform: "none" },
  },
}));

interface NavButtonProps {
  label: string;
  icon: UiIconName;
  onClick?: (event?: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  /** Shortcut shown in the tooltip, e.g. "ArrowLeft". */
  shortcut?: string;
  /** Stretch to the width of the slot (the docked bar). */
  fill?: boolean;
  /** accent: the green "done" look, for a saved game. */
  tone?: "plain" | "accent";
}

const SHORTCUT_NAMES: Record<string, string> = {
  ArrowLeft: "Left arrow",
  ArrowRight: "Right arrow",
  ArrowUp: "Up arrow",
  ArrowDown: "Down arrow",
};

/**
 * Icon button for the board toolbar: a raised key, 44 px (48 on phones) on
 * the kit's solid lower edge, which it drops onto when pressed.
 */
export const NavButton = forwardRef<HTMLButtonElement, NavButtonProps>(
  function NavButton(
    { label, icon, onClick, disabled, shortcut, fill = false, tone = "plain" },
    ref
  ) {
    const keyName = shortcut ? (SHORTCUT_NAMES[shortcut] ?? shortcut) : "";
    return (
      <Tooltip title={shortcut ? `${label} (${keyName})` : label}>
        <span
          style={{
            display: "inline-flex",
            flex: fill ? "1 1 0" : "none",
            minWidth: 0,
          }}
        >
          <NavButtonRoot
            ref={ref}
            type="button"
            aria-label={label}
            aria-keyshortcuts={shortcut}
            onClick={onClick}
            disabled={disabled}
            fill={fill}
            tone={tone}
          >
            <UiIcon name={icon} size={20} />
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
