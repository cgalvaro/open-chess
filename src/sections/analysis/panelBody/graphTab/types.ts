import type { MoveClassification } from "@/types/enums";

/** One point of the evaluation graph. */
export interface ChartItemData {
  moveNb: number;
  /** Pawns from White's side, clamped to plus or minus 3 by the producer. */
  value: number;
  cp?: number;
  mate?: number;
  moveClassification?: MoveClassification;
}
