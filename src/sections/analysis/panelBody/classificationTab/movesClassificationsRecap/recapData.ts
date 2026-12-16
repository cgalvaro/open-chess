import { MoveClassification } from "@/types/enums";
import type { PositionEval } from "@/types/eval";

/** The word shown for each classification. */
export const CLASSIFICATION_LABELS: Record<MoveClassification, string> = {
  [MoveClassification.Splendid]: "Brilliant",
  [MoveClassification.Perfect]: "Only move",
  [MoveClassification.Best]: "Best",
  [MoveClassification.Excellent]: "Excellent",
  [MoveClassification.Okay]: "Good",
  [MoveClassification.Opening]: "Book",
  [MoveClassification.Forced]: "Forced",
  [MoveClassification.Inaccuracy]: "Inaccuracy",
  [MoveClassification.Mistake]: "Mistake",
  [MoveClassification.Blunder]: "Blunder",
};

export type Side = "white" | "black";

/**
 * Position indices holding a move of the given side and classification.
 * Index 0 is the start position: it has no move and is never listed. White
 * moves end on odd indices, Black moves on even ones.
 */
export const indicesOf = (
  positions: PositionEval[] | undefined,
  classification: MoveClassification,
  side: Side
): number[] => {
  const found: number[] = [];
  (positions ?? []).forEach((position, index) => {
    if (index === 0) return;
    if ((index % 2 === 1) !== (side === "white")) return;
    if (position?.moveClassification === classification) found.push(index);
  });
  return found;
};

/**
 * Where a click on a count goes: the first such position after the moves
 * already on the board, else the first one of the game (unless that is the
 * position shown). Undefined when there is nowhere to go.
 */
export const jumpTarget = (
  indices: number[],
  movesOnBoard: number
): number | undefined => {
  const target = indices.find((i) => i > movesOnBoard) ?? indices[0];
  if (target === undefined || target <= 0 || target === movesOnBoard) {
    return undefined;
  }
  return target;
};
