import { styled } from "@mui/material/styles";
import { GameOutcome, OUTCOME_LABEL } from "./ResultTile";

/** The glyphs, drawn as bold strokes so they read at any size: "+", "=", "−". */
const GLYPH: Record<GameOutcome, string> = {
  win: "M12 5.5v13M5.5 12h13",
  draw: "M6 9h12M6 15h12",
  loss: "M5.5 12h13",
};

const FILL: Record<GameOutcome, [string, string]> = {
  win: ["var(--color-accent)", "var(--color-accent-edge)"],
  loss: ["var(--color-error)", "var(--color-error-edge)"],
  draw: [
    "var(--color-muted)",
    "color-mix(in oklch, var(--color-muted) 70%, var(--color-illo-line))",
  ],
};

const Badge = styled("span", {
  shouldForwardProp: (p) => p !== "outcome" && p !== "size",
})<{ outcome: GameOutcome; size: number }>(({ outcome, size }) => ({
  display: "inline-grid",
  placeItems: "center",
  flex: "none",
  width: size,
  height: size,
  borderRadius: "var(--radius-sm)",
  background: FILL[outcome][0],
  // A solid lower edge inside the square, so it reads as a pressed stamp.
  boxShadow: `inset 0 -${Math.max(2, Math.round(size / 12))}px 0 0 ${FILL[outcome][1]}`,
  color: "var(--color-on-solid)",
  lineHeight: 0,
  paddingBottom: Math.max(2, Math.round(size / 12)),
  boxSizing: "border-box",
  userSelect: "none",
}));

export interface ResultBadgeProps {
  outcome: GameOutcome;
  /** Square size in px. Default 32. */
  size?: number;
}

/**
 * A game result as a solid square with its glyph: "+" won, "=" drawn, "−"
 * lost. The glyph and the accessible name carry the result, the fill only
 * repeats it.
 */
export function ResultBadge({ outcome, size = 32 }: ResultBadgeProps) {
  return (
    <Badge
      outcome={outcome}
      size={size}
      role="img"
      aria-label={OUTCOME_LABEL[outcome]}
      title={OUTCOME_LABEL[outcome]}
    >
      <svg
        viewBox="0 0 24 24"
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        aria-hidden
        focusable="false"
      >
        <path
          d={GLYPH[outcome]}
          fill="none"
          stroke="currentColor"
          strokeWidth={3.6}
          strokeLinecap="round"
        />
      </svg>
    </Badge>
  );
}
