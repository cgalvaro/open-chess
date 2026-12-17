import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";
import { UiIcon, type UiIconName } from "@/components/ui";
import { shell } from "@/theme/tokens";

const Key = styled("button")({
  flex: "1 1 0",
  minWidth: 0,
  minHeight: 52,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 2,
  padding: "4px 2px",
  border: "none",
  borderRadius: "var(--radius-control)",
  background: "transparent",
  color: "var(--color-ink)",
  font: "inherit",
  fontSize: "var(--text-xs)",
  fontWeight: 600,
  lineHeight: 1.1,
  cursor: "pointer",
  transition:
    "background-color var(--dur-micro) var(--ease-out), transform var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover:not(:disabled)": { background: "var(--color-paper-2)" },
  },
  "&:active:not(:disabled)": {
    background: "var(--color-paper-3)",
    transform: "translateY(var(--edge-press))",
  },
  "&:disabled": {
    color: "var(--color-muted)",
    opacity: 0.55,
    cursor: "default",
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: -2,
  },
  "@media (prefers-reduced-motion: reduce)": {
    transition: "none",
    "&:active:not(:disabled)": { transform: "none" },
  },
});

export interface DockItem {
  /** Visible short label under the icon. */
  label: string;
  /** Full accessible name. */
  name: string;
  icon: UiIconName;
  onClick: () => void;
  disabled?: boolean;
  shortcut?: string;
}

/** The phone navigation for the line: icon over a visible word, 52 px keys. */
export function ExplorerDock({ items }: { items: DockItem[] }) {
  return (
    <Box
      role="toolbar"
      aria-label="Explorer navigation"
      sx={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: `calc(${shell.mobileBarHeight}px + env(safe-area-inset-bottom))`,
        zIndex: "var(--z-sticky)",
        display: "flex",
        alignItems: "stretch",
        gap: "2px",
        padding:
          "4px max(var(--space-md), env(safe-area-inset-right)) 4px max(var(--space-md), env(safe-area-inset-left))",
        background: "var(--color-paper)",
        boxShadow: "0 -1px 0 0 var(--color-rule-2)",
      }}
    >
      {items.map((item) => (
        <Key
          key={item.label}
          type="button"
          aria-label={item.name}
          aria-keyshortcuts={item.shortcut}
          disabled={item.disabled}
          onClick={item.onClick}
        >
          <UiIcon name={item.icon} size={22} />
          <span>{item.label}</span>
        </Key>
      ))}
    </Box>
  );
}
