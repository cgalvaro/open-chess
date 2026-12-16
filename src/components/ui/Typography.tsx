import { styled } from "@mui/material/styles";
import { ComponentPropsWithoutRef, ElementType } from "react";

/* Small typographic primitives. They read token CSS variables only. */

type LabelTone = "muted" | "default" | "accent";

const LabelRoot = styled("div", {
  shouldForwardProp: (p) => p !== "tone",
})<{ tone: LabelTone }>(({ tone }) => ({
  fontFamily: "var(--font-body)",
  fontSize: "var(--text-sm)",
  fontWeight: tone === "muted" ? 400 : 600,
  lineHeight: 1.4,
  color: tone === "muted" ? "var(--color-muted)" : "var(--color-ink)",
}));

export interface LabelProps extends ComponentPropsWithoutRef<"div"> {
  /** muted (default) for captions and field names, default or accent for a stronger label in ink. */
  tone?: LabelTone;
  as?: ElementType;
}

/**
 * A plain label: the body face a step smaller, sentence case, untracked.
 * Use it for figure labels, captions and group names. Never above a heading
 * to announce it; a heading says what it is on its own.
 */
export function Label({ tone = "muted", ...rest }: LabelProps) {
  return <LabelRoot tone={tone} {...rest} />;
}

const ProseRoot = styled("p", {
  shouldForwardProp: (p) => p !== "size",
})<{ size: "sm" | "md" | "lg" }>(({ size }) => ({
  margin: 0,
  maxWidth: "65ch",
  fontFamily: "var(--font-body)",
  fontSize:
    size === "lg"
      ? "var(--text-lg)"
      : size === "md"
        ? "var(--text-md)"
        : "var(--text-sm)",
  lineHeight: size === "lg" ? 1.45 : 1.6,
  fontWeight: 400,
  color: "var(--color-ink-2)",
  textWrap: "pretty",
  "& em": { fontStyle: "normal", fontWeight: 600, color: "var(--color-ink)" },
  "& em.warn": { color: "var(--q-text-mistake)" },
  "& strong, & b": { fontWeight: 600, color: "var(--color-ink)" },
}));

export interface ProseProps extends ComponentPropsWithoutRef<"p"> {
  size?: "sm" | "md" | "lg";
  /** Kept for callers; prose is always roman. */
  italic?: boolean;
  as?: ElementType;
}

/**
 * Reading text for ideas, annotations and plain-language insight.
 * An <em> inside is set in ink at 600 (never italic); <em className="warn"> takes the mistake colour.
 */
export function Prose({ size = "md", italic, ...rest }: ProseProps) {
  void italic; // accepted for callers, prose is always roman
  return <ProseRoot size={size} {...rest} />;
}

type NotationTone = "default" | "muted" | "faint" | "current" | "accent";

const NotationRoot = styled("span", {
  shouldForwardProp: (p) => p !== "tone" && p !== "size",
})<{ tone: NotationTone; size: number }>(({ tone, size }) => ({
  fontFamily: "var(--font-outlier)",
  fontSize: size,
  fontWeight: 400,
  fontVariantNumeric: "tabular-nums",
  letterSpacing: 0,
  whiteSpace: "nowrap",
  color:
    tone === "muted"
      ? "var(--color-ink-2)"
      : tone === "faint"
        ? "var(--color-muted)"
        : tone === "accent"
          ? "var(--color-accent)"
          : tone === "current"
            ? "var(--color-accent-ink)"
            : "var(--color-ink)",
  ...(tone === "current" && {
    background: "var(--color-accent)",
    borderRadius: "var(--radius-sm)",
    padding: "1px 5px",
  }),
}));

export interface NotationProps extends ComponentPropsWithoutRef<"span"> {
  /** "current" marks the move on the board: the selection, in the accent. */
  tone?: NotationTone;
  /** Font size in px. Default 14. */
  size?: number;
}

/** IBM Plex Mono for moves, evaluations, clocks and ECO codes. */
export function Notation({
  tone = "default",
  size = 14,
  ...rest
}: NotationProps) {
  return <NotationRoot tone={tone} size={size} {...rest} />;
}

/** Region heading (Epilogue 600, the section size). */
export const CardTitle = styled("h2")({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-section)",
  fontWeight: "var(--title-weight)",
  lineHeight: 1.2,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
});

/** Item heading inside a list or table row (Epilogue 600, body size). */
export const ItemTitle = styled("h3")({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-title)",
  fontWeight: 600,
  lineHeight: 1.3,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
});

/** Secondary text: a step smaller, muted. */
export const Meta = styled("p")({
  margin: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.5,
  color: "var(--color-muted)",
});

/** Text for screen readers only. */
export const VisuallyHidden = styled("span")({
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
  border: 0,
});
