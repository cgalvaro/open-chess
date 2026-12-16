import { Box } from "@mui/material";
import { useAtomValue } from "jotai";
import { QualityBadge, qualityFromClassification } from "@/components/ui";
import { useChessActions } from "@/hooks/useChessActions";
import type { MoveClassification } from "@/types/enums";
import { boardAtom, gameAtom, gameEvalAtom } from "../../../states";
import {
  CLASSIFICATION_LABELS,
  indicesOf,
  jumpTarget,
  type Side,
} from "./recapData";

export const RECAP_COLUMNS =
  "minmax(0, 1fr) minmax(0, 7rem) minmax(0, 7rem)" as const;

interface CountProps {
  classification: MoveClassification;
  side: Side;
}

function Count({ classification, side }: CountProps) {
  const gameEval = useAtomValue(gameEvalAtom);
  const board = useAtomValue(boardAtom);
  const game = useAtomValue(gameAtom);
  const { goToMove } = useChessActions(boardAtom);

  const indices = indicesOf(gameEval?.positions, classification, side);
  const count = indices.length;
  const label = CLASSIFICATION_LABELS[classification].toLowerCase();

  const jump = () => {
    if (count === 0) return;
    const target = jumpTarget(indices, board.history().length);
    if (target !== undefined) goToMove(target, game);
  };

  return (
    <Box
      component="button"
      type="button"
      disabled={count === 0}
      onClick={jump}
      aria-label={`${count} ${label} by ${side === "white" ? "White" : "Black"}`}
      sx={{
        position: "relative",
        justifySelf: "end",
        minWidth: 32,
        minHeight: 30,
        padding: "0 var(--space-2xs)",
        border: "none",
        borderRadius: "var(--radius-sm)",
        background: "transparent",
        font: "inherit",
        fontSize: "var(--text-sm)",
        fontVariantNumeric: "tabular-nums",
        fontWeight: count > 0 ? 600 : 400,
        color: count > 0 ? "var(--color-ink)" : "var(--color-muted)",
        cursor: "pointer",
        transition: "background-color var(--dur-micro) var(--ease-out)",
        "&::after": {
          content: '""',
          position: "absolute",
          inset: "-7px",
        },
        "@media (hover: hover)": {
          "&:hover:not(:disabled)": { background: "var(--color-paper-3)" },
        },
        "&:active:not(:disabled)": { background: "var(--color-paper-3)" },
        "&:focus-visible": {
          outline: "2px solid var(--color-focus)",
          outlineOffset: 2,
        },
        "&:disabled": { cursor: "default" },
      }}
    >
      {count}
    </Box>
  );
}

/** One move type: its badge and word, then the White and Black counts. */
export default function ClassificationRow({
  classification,
}: {
  classification: MoveClassification;
}) {
  return (
    <Box
      role="row"
      sx={{
        display: "grid",
        gridTemplateColumns: RECAP_COLUMNS,
        alignItems: "center",
        minHeight: 40,
        padding: "0 var(--row-pad-x)",
        borderRadius: "var(--radius-control)",
        transition: "background-color var(--dur-micro) var(--ease-out)",
        "@media (hover: hover)": {
          "&:hover": { background: "var(--color-paper-2)" },
        },
      }}
    >
      <Box role="rowheader" sx={{ minWidth: 0 }}>
        <QualityBadge
          quality={qualityFromClassification(classification)}
          size={16}
          withLabel
          label={CLASSIFICATION_LABELS[classification]}
        />
      </Box>
      <Box role="cell" sx={{ display: "grid" }}>
        <Count classification={classification} side="white" />
      </Box>
      <Box role="cell" sx={{ display: "grid" }}>
        <Count classification={classification} side="black" />
      </Box>
    </Box>
  );
}
