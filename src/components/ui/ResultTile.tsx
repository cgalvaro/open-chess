import { styled } from "@mui/material/styles";

export type GameOutcome = "win" | "loss" | "draw";

const LETTER: Record<GameOutcome, string> = { win: "W", loss: "L", draw: "D" };
export const OUTCOME_LABEL: Record<GameOutcome, string> = {
  win: "Won",
  loss: "Lost",
  draw: "Drawn",
};

const Tile = styled("span", {
  shouldForwardProp: (p) => p !== "outcome" && p !== "size",
})<{ outcome: GameOutcome; size: number }>(({ outcome, size }) => ({
  display: "inline-grid",
  placeItems: "center",
  flex: "none",
  width: size,
  height: size,
  borderRadius: "var(--radius-sm)",
  fontFamily: "var(--font-body)",
  fontWeight: 600,
  fontSize: Math.round(size * 0.5),
  lineHeight: 1,
  boxSizing: "border-box",
  ...(outcome === "win" && {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
  }),
  ...(outcome === "loss" && {
    background: "var(--color-error-soft)",
    color: "var(--color-error-soft-ink)",
  }),
  ...(outcome === "draw" && {
    background: "var(--color-paper-3)",
    color: "var(--color-ink-2)",
  }),
}));

export interface ResultTileProps {
  outcome: GameOutcome;
  /** Square size in px. Default 28. */
  size?: number;
}

/** W / L / D letter tile: soft green for a win, soft red for a loss, grey for a draw. The letter carries the result. */
export function ResultTile({ outcome, size = 28 }: ResultTileProps) {
  return (
    <Tile
      outcome={outcome}
      size={size}
      role="img"
      aria-label={OUTCOME_LABEL[outcome]}
      title={OUTCOME_LABEL[outcome]}
    >
      {LETTER[outcome]}
    </Tile>
  );
}
