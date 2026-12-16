import { styled } from "@mui/material/styles";
import { ReactNode } from "react";
import { UiIcon, UiIconName } from "./UiIcon";

/*
 * Tags carry state and nothing else. Soft fills, no outlines:
 * - neutral: out or not yet, a quiet paper step
 * - solid: at rest, a deeper paper step
 * - accent and ok: in, done or open, the soft green
 * - warn: the warning word on a paper step
 * - danger: the soft red
 * The label is always a word; colour never carries the state alone.
 */
export type StatusChipVariant =
  | "neutral"
  | "solid"
  | "ok"
  | "warn"
  | "danger"
  | "accent";

const tones: Record<StatusChipVariant, Record<string, string>> = {
  neutral: {
    color: "var(--color-muted)",
    background: "var(--color-paper-2)",
    boxShadow: "inset 0 0 0 1px var(--color-rule-2)",
  },
  solid: {
    color: "var(--color-ink-2)",
    background: "var(--color-paper-3)",
  },
  ok: {
    color: "var(--color-accent-soft-ink)",
    background: "var(--color-accent-soft)",
  },
  accent: {
    color: "var(--color-accent-soft-ink)",
    background: "var(--color-accent-soft)",
  },
  warn: {
    color: "var(--color-warning)",
    background: "var(--color-paper-2)",
    boxShadow: "inset 0 0 0 1px var(--color-rule-2)",
  },
  danger: {
    color: "var(--color-error-soft-ink)",
    background: "var(--color-error-soft)",
  },
};

const Root = styled("span", {
  shouldForwardProp: (p) => p !== "variant" && p !== "size",
})<{ variant: StatusChipVariant; size: "sm" | "md" }>(({ variant, size }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  height: size === "sm" ? 22 : 26,
  padding: size === "sm" ? "0 9px" : "0 11px",
  borderRadius: "var(--radius-pill)",
  fontSize: "var(--text-xs)",
  fontWeight: 500,
  whiteSpace: "nowrap",
  lineHeight: 1,
  ...tones[variant],
}));

export interface StatusChipProps {
  /** Always a word: chips never rely on colour alone. */
  label: ReactNode;
  variant?: StatusChipVariant;
  /** Optional icon from the kit. None by default. */
  icon?: UiIconName | null;
  size?: "sm" | "md";
  title?: string;
}

/** A state tag: Reviewed, Not built yet, Off, In match. */
export function StatusChip({
  label,
  variant = "neutral",
  icon,
  size = "md",
  title,
}: StatusChipProps) {
  return (
    <Root variant={variant} size={size} title={title}>
      {icon && <UiIcon name={icon} size={12} strokeWidth={2} />}
      {label}
    </Root>
  );
}
