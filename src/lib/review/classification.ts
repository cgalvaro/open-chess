// Classification of every move of a reviewed game, with the opening label.
// The decision rules and their precedence are in spec A05 section 7.
import { getIsPieceSacrifice, isSimplePieceRecapture } from "@/lib/chess";
import { findOpening } from "@/lib/openings";
import { MoveClassification } from "@/types/enums";
import type { PositionEval } from "@/types/eval";
import {
  getLineWinPercentage,
  getPositionWinPercentage,
} from "./winPercentage";

/** Win-percentage swings, for the mover, that separate the classes. */
const NEAR_BEST = -2;
const OKAY_BELOW = -2;
const INACCURACY_BELOW = -5;
const MISTAKE_BELOW = -10;
const BLUNDER_BELOW = -20;
const DECISIVE_GAIN = 10;
const CRUSHING_WHITE = 97;
const CRUSHING_BLACK = 3;

const byLoss = (delta: number): MoveClassification => {
  if (delta < BLUNDER_BELOW) return MoveClassification.Blunder;
  if (delta < MISTAKE_BELOW) return MoveClassification.Mistake;
  if (delta < INACCURACY_BELOW) return MoveClassification.Inaccuracy;
  if (delta < OKAY_BELOW) return MoveClassification.Okay;
  return MoveClassification.Excellent;
};

export const getMovesClassification = (
  rawPositions: PositionEval[],
  uciMoves: string[],
  fens: string[]
): PositionEval[] => {
  const wins = rawPositions.map(getPositionWinPercentage);
  let currentOpening: string | undefined;

  const classify = (index: number): MoveClassification => {
    const before = rawPositions[index - 1];
    const after = rawPositions[index];
    const played = uciMoves[index - 1];

    const bookName = findOpening(fens[index])?.name;
    if (bookName) {
      currentOpening = bookName;
      return MoveClassification.Opening;
    }

    if (before.lines.length === 1) return MoveClassification.Forced;

    const whiteMoved = fens[index - 1].split(" ")[1] === "w";
    const sign = whiteMoved ? 1 : -1;
    const winBefore = wins[index - 1];
    const winAfter = wins[index];
    const delta = (winAfter - winBefore) * sign;

    const alternative = before.lines.find((line) => line.pv[0] !== played);
    const altWin =
      alternative === undefined ? undefined : getLineWinPercentage(alternative);

    // An alternative at exactly 0 % counts as no alternative (kept for parity).
    if (altWin !== undefined && altWin !== 0 && delta >= NEAR_BEST) {
      const losing = whiteMoved ? winAfter < 50 : winAfter > 50;
      const altCrushing = whiteMoved
        ? altWin > CRUSHING_WHITE
        : altWin < CRUSHING_BLACK;

      if (
        getIsPieceSacrifice(fens[index - 1], played, after.lines[0].pv) &&
        !losing &&
        !altCrushing
      ) {
        return MoveClassification.Splendid;
      }

      const recapture =
        index >= 2 &&
        isSimplePieceRecapture(fens[index - 2], [uciMoves[index - 2], played]);
      const crossedEven =
        (winBefore < 50 && winAfter > 50) || (winBefore > 50 && winAfter < 50);
      const changedOutcome = delta > DECISIVE_GAIN && crossedEven;
      const onlyGoodMove = (winAfter - altWin) * sign > DECISIVE_GAIN;

      if (
        !recapture &&
        !losing &&
        !altCrushing &&
        (changedOutcome || onlyGoodMove)
      ) {
        return MoveClassification.Perfect;
      }
    }

    if (played === before.bestMove) return MoveClassification.Best;

    return byLoss(delta);
  };

  return rawPositions.map((position, index) => {
    if (index === 0) return position;
    const moveClassification = classify(index);
    return { ...position, opening: currentOpening, moveClassification };
  });
};
