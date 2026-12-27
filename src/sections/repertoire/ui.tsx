import { Box, Button, IconButton } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { ReactNode } from "react";
import { UiIcon, type UiIconName } from "@/components/ui";
import { shell } from "@/theme/tokens";

/** Board views fill the screen below the page padding. */
export const boardStage = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) clamp(424px, 42%, 544px)",
  columnGap: { md: "var(--space-md)", lg: "var(--space-lg)" },
  height: "calc(100dvh - var(--tabs-h, 0px) - 2 * var(--space-xl))",
  minHeight: 560,
} as const;

export const Skeleton = styled("div")({
  borderRadius: "var(--radius-control)",
  background: "var(--color-inset)",
  "@media (prefers-reduced-motion: no-preference)": {
    animation: "repertoire-pulse 1.4s var(--ease-in-out) infinite",
  },
  "@keyframes repertoire-pulse": {
    "0%, 100%": { opacity: 1 },
    "50%": { opacity: 0.55 },
  },
});

export const Loading = ({
  label,
  heights,
}: {
  label: string;
  heights: number[];
}) => (
  <Box role="status" aria-label={label} sx={{ display: "grid", gap: 1 }}>
    {heights.map((height, i) => (
      <Skeleton key={i} style={{ height }} />
    ))}
  </Box>
);

const Quiet = styled("div")({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "var(--space-sm)",
  fontSize: "var(--text-sm)",
  lineHeight: 1.5,
  color: "var(--color-ink-2)",
  "& p": { margin: 0, flex: "1 1 220px" },
});

export const ErrorNote = ({
  children,
  onRetry,
}: {
  children: ReactNode;
  onRetry?: () => void;
}) => (
  <Quiet role="alert">
    <p>{children}</p>
    {onRetry && (
      <Button size="small" variant="outlined" onClick={onRetry}>
        Try again
      </Button>
    )}
  </Quiet>
);

export const Text = styled("p")({
  margin: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.5,
  color: "var(--color-muted)",
  textWrap: "pretty",
});

const HeadRow = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-2xs)",
  minHeight: 44,
  "& h1": {
    flex: 1,
    minWidth: 0,
    margin: 0,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-lg)",
    fontWeight: "var(--title-weight)",
    lineHeight: 1.25,
    letterSpacing: "var(--tracking-head)",
    color: "var(--color-ink)",
  },
  [`@media (min-width: ${shell.mobileMax + 1}px)`]: {
    "& h1": { fontSize: "var(--text-xl)" },
  },
});

/** The head of a board view: back to the overview, then what this is. */
export const ViewHead = ({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children?: ReactNode;
}) => (
  <HeadRow>
    <IconButton
      aria-label="Back to the overview"
      onClick={onBack}
      sx={{ width: 44, height: 44, marginLeft: "-10px" }}
    >
      <UiIcon name="arrowLeft" size={22} />
    </IconButton>
    <h1>{title}</h1>
    {children}
  </HeadRow>
);

const DockRoot = styled("div")({
  position: "fixed",
  left: 0,
  right: 0,
  bottom: `calc(${shell.mobileBarHeight}px + env(safe-area-inset-bottom))`,
  zIndex: "var(--z-sticky)",
  display: "flex",
  gap: 2,
  padding:
    "4px max(var(--space-md), env(safe-area-inset-right)) 4px max(var(--space-md), env(safe-area-inset-left))",
  background: "var(--color-paper)",
  boxShadow: "0 -1px 0 0 var(--color-rule-2)",
});

const DockKey = styled("button")({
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
  "&:active:not(:disabled)": { background: "var(--color-paper-3)" },
  "&:disabled": { color: "var(--color-muted)", opacity: 0.55 },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: -2,
  },
});

export interface DockItem {
  label: string;
  name: string;
  icon: UiIconName;
  onClick: () => void;
  disabled?: boolean;
}

/** Phones: the board's keys above the tab bar, in thumb reach. */
export const Dock = ({
  label,
  items,
}: {
  label: string;
  items: DockItem[];
}) => (
  <>
    <Box aria-hidden sx={{ height: 72 }} />
    <DockRoot role="toolbar" aria-label={label}>
      {items.map((item) => (
        <DockKey
          key={item.label}
          type="button"
          aria-label={item.name}
          disabled={item.disabled}
          onClick={item.onClick}
        >
          <UiIcon name={item.icon} size={22} />
          <span>{item.label}</span>
        </DockKey>
      ))}
    </DockRoot>
  </>
);
