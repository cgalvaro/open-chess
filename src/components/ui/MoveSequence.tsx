import { styled } from "@mui/material/styles";
import { Fragment } from "react";
import type { NotationStyle } from "@/theme/notation";
import { MoveText } from "./MoveText";
import { moveNumberLabel, sideOfPly } from "./san";

const Root = styled("span", {
  shouldForwardProp: (p) => p !== "wrap",
})<{ wrap: boolean }>(({ wrap }) => ({
  display: "block",
  minWidth: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.7,
  color: "var(--color-ink-2)",
  ...(wrap
    ? { whiteSpace: "normal" }
    : {
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
      }),
  // Real gaps between moves; a move number hugs the move it numbers.
  "& .step": { marginRight: "0.7em", whiteSpace: "nowrap" },
  "& .num": {
    marginRight: "0.18em",
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
  },
  "& .first": { fontWeight: 600, color: "var(--color-ink)" },
}));

const MoveButton = styled("button")({
  position: "relative",
  display: "inline",
  padding: "1px 3px",
  margin: "0 -3px",
  border: "none",
  borderRadius: "var(--radius-sm)",
  background: "transparent",
  color: "inherit",
  font: "inherit",
  cursor: "pointer",
  transition: "background-color var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-3)" },
  },
  "&:active": { background: "var(--color-rule)" },
  "&:focus-visible": { outlineOffset: 0 },
});

export interface MoveSequenceProps {
  /** Moves in SAN, in order. */
  moves: string[];
  /** Ply index of the first move (0 = White's first move). */
  startPly: number;
  /** Set the first move in ink at 600. Default true. */
  emphasizeFirst?: boolean;
  /** Makes moves clickable; gets the index in `moves`. */
  onMoveClick?: (index: number) => void;
  /** Which moves are clickable when onMoveClick is set. Default "first". */
  clickable?: "first" | "all";
  /** Cap the number of moves drawn. */
  maxMoves?: number;
  /** Wrap onto several lines instead of ending with an ellipsis. */
  wrap?: boolean;
  /** Overrides the stored notation setting (previews). */
  notation?: NotationStyle;
  className?: string;
}

/**
 * A line of moves: muted move numbers, figurine moves with real gaps, the
 * first move emphasised and optionally a button. Engine lines, variations,
 * puzzle solutions and lesson lines use it.
 */
export function MoveSequence({
  moves,
  startPly,
  emphasizeFirst = true,
  onMoveClick,
  clickable = "first",
  maxMoves,
  wrap = false,
  notation,
  className,
}: MoveSequenceProps) {
  const shown = maxMoves ? moves.slice(0, maxMoves) : moves;
  return (
    <Root wrap={wrap} className={className}>
      {shown.map((san, i) => {
        const ply = startPly + i;
        const side = sideOfPly(ply);
        const num = moveNumberLabel(ply, i === 0);
        const first = i === 0 && emphasizeFirst;
        const move = (
          <MoveText
            san={san}
            side={side}
            notation={notation}
            className={first ? "first" : undefined}
          />
        );
        const canClick = !!onMoveClick && (clickable === "all" || i === 0);
        return (
          <Fragment key={`${ply}-${san}`}>
            <span className="step">
              {num && <span className="num">{num}</span>}
              {canClick ? (
                <MoveButton type="button" onClick={() => onMoveClick(i)}>
                  {move}
                </MoveButton>
              ) : (
                move
              )}
            </span>{" "}
          </Fragment>
        );
      })}
    </Root>
  );
}
