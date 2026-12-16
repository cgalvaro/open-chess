import { ComponentPropsWithoutRef, ElementType } from "react";
import { Card } from "./Card";

type PanelPadding = "none" | "md" | "lg";
type PanelTone = "default" | "tint";

export interface PanelProps
  extends Omit<ComponentPropsWithoutRef<"div">, "onClick"> {
  /** Element to render. Default div; use section with a heading inside. */
  as?: ElementType;
  /** Inner space. Default "lg" (24px, 16px on phones). */
  padding?: PanelPadding;
  /** default: a raised card. tint: the green card, for the one thing to do now. */
  tone?: PanelTone;
}

/**
 * The panel is a Card: a raised surface on its solid lower edge, grouping
 * something of another kind (the next action, the review verdict, the engine
 * block, a group of figures). Never a panel inside a panel: a nested one
 * flattens to plain content. Kept as its own name for existing callers.
 */
export function Panel({
  padding = "lg",
  tone = "default",
  ...rest
}: PanelProps) {
  return (
    <Card
      data-panel=""
      padding={padding}
      tone={tone === "tint" ? "tint" : "raised"}
      {...rest}
    />
  );
}
