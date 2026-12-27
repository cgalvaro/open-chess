import { styled } from "@mui/material/styles";
import { ComponentPropsWithoutRef, ElementType } from "react";
import { EvalChip, Evaluation } from "./EvalChip";
import { MoveSequence } from "./MoveSequence";

const Row = styled("div", {
  shouldForwardProp: (p) => p !== "lead" && p !== "as",
})<{ lead: boolean }>(({ lead }) => ({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  alignItems: "center",
  columnGap: "var(--space-sm)",
  minHeight: 44,
  padding: "var(--space-2xs) var(--space-sm)",
  // The chip lines up with the panel's titles; the wash reaches past it.
  marginInline: "calc(-1 * var(--space-sm))",
  borderRadius: "var(--radius-control)",
  color: lead ? "var(--color-ink)" : "var(--color-ink-2)",
  transition: "background-color var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-3)" },
  },
  "[data-panel] > &, [data-panel] &": {
    "@media (hover: hover)": {
      "&:hover": { background: "var(--color-paper)" },
    },
  },
  "& + &": { marginTop: 2 },
  // Every move is a button: give it a 44 px tall hit area. The line clips its
  // overflow, so it gets the room as padding, not layout.
  "& > span:last-of-type": { paddingBlock: "9px", marginBlock: "-9px" },
  "& > span button::after": {
    content: '""',
    position: "absolute",
    inset: "-8px -4px",
  },
}));

const SkeletonBar = styled("span")({
  display: "block",
  height: 10,
  borderRadius: "var(--radius-sm)",
  background: "var(--color-paper-3)",
});

export interface EngineLineProps
  extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  /** Element to render. Default div; use li inside a list. */
  as?: ElementType;
  evaluation: Evaluation;
  /** The principal variation in SAN. */
  moves: string[];
  /** Ply index of the first move (0 = White's first move). */
  startPly: number;
  /** Plays the first move on the board. */
  onPlayFirst?: () => void;
  /** Makes every move a button; gets the index in `moves`. */
  onMoveClick?: (index: number) => void;
  /** Moves drawn before the ellipsis. Default 10. */
  maxMoves?: number;
  /** The top line: ink instead of ink-2. */
  lead?: boolean;
  /** No result yet: skeleton bars in place of the chip and the moves. */
  loading?: boolean;
}

/**
 * One suggested line: an evaluation chip, then the moves in figurine notation
 * with muted move numbers. The first move is emphasised and, with
 * onPlayFirst, a button (or every move, with onMoveClick). Stack several
 * inside a list; each is its own row. The one engine line of the app: the
 * analysis panel uses it too.
 */
export function EngineLine({
  evaluation,
  moves,
  startPly,
  onPlayFirst,
  onMoveClick,
  maxMoves = 10,
  lead = false,
  loading = false,
  ...rest
}: EngineLineProps) {
  return (
    <Row lead={lead} {...rest}>
      {loading ? (
        <SkeletonBar style={{ width: 58, height: 26 }} />
      ) : (
        <EvalChip {...evaluation} />
      )}
      {loading ? (
        <SkeletonBar style={{ width: lead ? "78%" : "64%" }} />
      ) : (
        <MoveSequence
          moves={moves}
          startPly={startPly}
          maxMoves={maxMoves}
          clickable={onMoveClick ? "all" : "first"}
          onMoveClick={
            onMoveClick ?? (onPlayFirst ? () => onPlayFirst() : undefined)
          }
        />
      )}
    </Row>
  );
}
