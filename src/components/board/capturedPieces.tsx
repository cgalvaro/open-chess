import { Box } from "@mui/material";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { assetPath } from "@/lib/assetPath";
import { getMaterialDifference } from "@/lib/chess";
import { Color } from "@/types/enums";
import { pieceSetAtom } from "./states";
import { pieceOnPaperSx } from "./types";
export interface Props {
  /** The current position, for the material lead. */
  fen: string;
  /** The side that made the captures. */
  color: Color;
  /**
   * Pieces this side took, as piece codes ("bN", "bP"), read from the moves
   * played. A game that starts from a FEN only counts what was taken since.
   */
  captured: string[];
  /** Piece height in px. Default 20. */
  size?: number;
}
const ORDER = ["P", "N", "B", "R", "Q"];
const NAMES: Record<string, string> = {
  P: "pawn",
  N: "knight",
  B: "bishop",
  R: "rook",
  Q: "queen",
};

/** Pieces taken by `color`, grouped by kind, then the material lead. */
export default function CapturedPieces({
  fen,
  color,
  captured,
  size = 20,
}: Props) {
  const pieceSet = useAtomValue(pieceSetAtom);
  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const code of captured) counts.set(code, (counts.get(code) ?? 0) + 1);
    return [...counts.entries()]
      .map(([piece, count]) => ({ piece, count }))
      .sort((a, b) => ORDER.indexOf(a.piece[1]) - ORDER.indexOf(b.piece[1]));
  }, [captured]);
  // Positive when this side is ahead in material.
  const materialDiff =
    (color === Color.White ? 1 : -1) * getMaterialDifference(fen);
  if (!groups.length && materialDiff <= 0) return null;
  // Accessible name: what was taken, and the lead.
  const label = groups
    .map(
      ({ piece, count }) => `${count} ${NAMES[piece[1]]}${count > 1 ? "s" : ""}`
    )
    .join(", ");
  const overlap = Math.round(size * 0.42);
  return (
    <Box
      sx={{ display: "flex", alignItems: "center", minWidth: 0 }}
      role="img"
      aria-label={
        label
          ? `Took ${label}${materialDiff > 0 ? `, up ${materialDiff}` : ""}`
          : `Up ${materialDiff}`
      }
    >
      {groups.map(({ piece, count }) => (
        <Box
          key={piece}
          aria-hidden
          sx={{
            display: "flex",
            flex: "none",
            marginRight: `${Math.round(size * 0.18)}px`,
            paddingRight: `${overlap}px`,
          }}
        >
          {Array.from({ length: count }, (_, i) => (
            <Box
              key={i}
              sx={{
                width: size,
                height: size,
                marginRight: `-${overlap}px`,
                backgroundImage: `url(${assetPath(
                  `/piece/${pieceSet}/${piece}.svg`
                )})`,
                backgroundSize: "contain",
                backgroundRepeat: "no-repeat",
                ...pieceOnPaperSx,
              }}
            />
          ))}
        </Box>
      ))}
      {materialDiff > 0 && (
        <Box
          component="span"
          aria-hidden
          sx={{
            fontFamily: "var(--font-outlier)",
            fontSize: "var(--text-xs)",
            fontVariantNumeric: "tabular-nums",
            color: "var(--color-muted)",
          }}
        >
          +{materialDiff}
        </Box>
      )}
    </Box>
  );
}
