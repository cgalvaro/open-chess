import { styled } from "@mui/material/styles";
import { ComponentPropsWithoutRef, ElementType } from "react";

type PanelPadding = "none" | "md" | "lg";
type PanelTone = "default" | "tint";

const Root = styled("div", {
  // "as" is not forwarded to the DOM: styled then renders the element it names.
  shouldForwardProp: (p) => p !== "pad" && p !== "tone" && p !== "as",
})<{ pad: PanelPadding; tone: PanelTone }>(({ pad, tone }) => ({
  position: "relative",
  minWidth: 0,
  borderRadius: "var(--radius-panel)",
  background:
    tone === "tint" ? "var(--color-accent-soft)" : "var(--color-paper-2)",
  padding:
    pad === "none" ? 0 : pad === "md" ? "var(--space-md)" : "var(--panel-pad)",
  "@media (max-width: 599px)": {
    padding: pad === "none" ? 0 : "var(--space-md)",
  },
  // Never a panel inside a panel: a nested one flattens to plain content.
  "& &, [data-panel] &": {
    background: "transparent",
    padding: 0,
    borderRadius: 0,
  },
}));

export interface PanelProps extends ComponentPropsWithoutRef<"div"> {
  /** Element to render. Default div; use section with a heading inside. */
  as?: ElementType;
  /** Inner space. Default "lg" (24px, 16px on phones). */
  padding?: PanelPadding;
  /** default: a paper step. tint: the soft green, for the one thing to do now. */
  tone?: PanelTone;
}

/**
 * The soft panel: a filled paper step with a generous radius, no border and
 * no shadow. Use it only to group something of another kind (the next action,
 * the review verdict, the engine block, a group of figures), never a panel
 * inside a panel, and never for every region of a screen.
 */
export function Panel({
  padding = "lg",
  tone = "default",
  ...rest
}: PanelProps) {
  return <Root data-panel="" pad={padding} tone={tone} {...rest} />;
}
