// Win percentage of an engine evaluation, from White's side (0 to 100).
// Formula and multiplier: lichess.org accuracy page. This file must not import
// @/lib/chess, which imports it (see docs/cleanroom/specs/A05.md section 2).
import { ceilsNumber } from "@/lib/math";
import type { LineEval, PositionEval } from "@/types/eval";

/** Logistic multiplier applied to the clamped centipawn score. */
const CP_MULTIPLIER = -0.00368208;
/** Centipawn scores beyond this magnitude count as this magnitude. */
const CP_CAP = 1000;

export const getLineWinPercentage = (line: LineEval): number => {
  if (line.cp !== undefined) {
    const clamped = ceilsNumber(line.cp, -CP_CAP, CP_CAP);
    return 50 + 50 * (2 / (1 + Math.exp(CP_MULTIPLIER * clamped)) - 1);
  }
  if (line.mate !== undefined) {
    return line.mate > 0 ? 100 : 0;
  }
  throw new Error("No cp or mate in line");
};

/** Decided by the first stored line only; a position without lines throws. */
export const getPositionWinPercentage = (position: PositionEval): number =>
  getLineWinPercentage(position.lines[0]);
